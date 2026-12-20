import os
import hmac
import time
import json
import uuid
import base64
import hashlib
import secrets
import logging
import asyncio
from datetime import datetime, timezone
from typing import Optional, Dict, Any, Tuple, List

import httpx
from fastapi import APIRouter, HTTPException, Header, Request
from pydantic import BaseModel, Field

logger = logging.getLogger("StreetAI.BillingSupabase")

billing_router = APIRouter(prefix="/api/v1/billing", tags=["Billing & Auth"])

PLAN_CATALOG: Dict[str, Dict[str, Any]] = {
    "free": {"monthly_usd": 0.0, "yearly_monthly_usd": 0.0, "scan_limit": 2},
    "pro": {"monthly_usd": 39.0, "yearly_monthly_usd": 29.0, "scan_limit": 60},
    "premium": {"monthly_usd": 139.0, "yearly_monthly_usd": 109.0, "scan_limit": 999999},
}

_SUPABASE_CLIENT = None
_NGN_FX_CACHE: Tuple[float, float] = (0.0, 0.0)


def _current_month_key() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m")


def _get_flw_secret_key() -> str:
    return (
        os.getenv("FLW_SECRET_KEY", "").strip()
        or os.getenv("FLUTTERWAVE_SECRET_KEY", "").strip()
    )


def _get_flw_secret_hash() -> str:
    return (
        os.getenv("FLW_SECRET_HASH", "").strip()
        or os.getenv("FLW_WEBHOOK_SECRET_HASH", "").strip()
        or os.getenv("FLUTTERWAVE_SECRET_HASH", "").strip()
    )


def get_supabase_admin():
    """Singleton Supabase service-role client (bypasses RLS for server-enforced quotas & webhooks)."""
    global _SUPABASE_CLIENT
    if _SUPABASE_CLIENT is not None:
        return _SUPABASE_CLIENT

    url = os.getenv("SUPABASE_URL", "").strip()
    key = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip()
    if not url or not key:
        return None

    from supabase import create_client
    _SUPABASE_CLIENT = create_client(url, key)
    return _SUPABASE_CLIENT


def _extract_bearer_token(authorization: Optional[str]) -> Optional[str]:
    if not authorization:
        return None
    parts = authorization.strip().split(" ", 1)
    if len(parts) == 2 and parts[0].lower() == "bearer" and parts[1].strip():
        return parts[1].strip()
    return None


async def verify_supabase_user(authorization: Optional[str], required: bool = True) -> Optional[Dict[str, str]]:
    """Verifies a Supabase access token via Supabase Auth API (works with both HS256 & asymmetric JWKS)."""
    token = _extract_bearer_token(authorization)
    if not token:
        if required:
            raise HTTPException(status_code=401, detail="Authentication required. Please sign in.")
        return None

    sb = get_supabase_admin()
    if sb is None:
        if required:
            raise HTTPException(status_code=503, detail="Supabase is not configured on the backend.")
        return None

    try:
        res = await asyncio.to_thread(sb.auth.get_user, token)
        user = getattr(res, "user", None)
        if not user or not getattr(user, "id", None):
            raise HTTPException(status_code=401, detail="Invalid or expired session token.")
        meta = getattr(user, "user_metadata", None) or {}
        return {
            "id": str(user.id),
            "email": str(getattr(user, "email", "") or ""),
            "workspace_name": str(meta.get("workspace_name") or meta.get("full_name") or meta.get("name") or ""),
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.debug(f"Supabase token verification failed: {e}")
        if required:
            raise HTTPException(status_code=401, detail="Session expired. Please sign in again.")
        return None


def _ensure_and_reset_profile_sync(user_id: str, email: str, workspace_name: str = "") -> Dict[str, Any]:
    sb = get_supabase_admin()
    if sb is None:
        raise RuntimeError("Supabase client unavailable")

    month_key = _current_month_key()
    res = sb.table("profiles").select("*").eq("id", user_id).limit(1).execute()
    rows = res.data or []

    if not rows:
        new_row = {
            "id": user_id,
            "email": email,
            "workspace_name": workspace_name,
            "plan": "free",
            "subscription_status": "inactive",
            "scans_used_month": 0,
            "quota_month_key": month_key,
        }
        sb.table("profiles").upsert(new_row, on_conflict="id").execute()
        profile = new_row
    else:
        profile = dict(rows[0])
        # Automatic monthly reset on the 1st of every month
        if profile.get("quota_month_key") != month_key:
            sb.table("profiles").update({
                "scans_used_month": 0,
                "quota_month_key": month_key,
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }).eq("id", user_id).execute()
            profile["scans_used_month"] = 0
            profile["quota_month_key"] = month_key

    plan = profile.get("plan", "free")
    if plan not in PLAN_CATALOG:
        plan = "free"
    profile["plan"] = plan
    profile["scan_limit"] = PLAN_CATALOG[plan]["scan_limit"]
    return profile


async def enforce_user_scan_quota(authorization: Optional[str]) -> Optional[Dict[str, Any]]:
    """
    Called at the top of `/api/v1/intelligence/scan`.
    - When Supabase is configured and `ENFORCE_AUTH_ON_SCAN=true`, requires a valid JWT and checks monthly quota.
    - Returns the verified user profile (or None if auth enforcement is explicitly disabled).
    """
    sb = get_supabase_admin()
    enforce = os.getenv("ENFORCE_AUTH_ON_SCAN", "true").strip().lower() in ("1", "true", "yes")
    if sb is None:
        return None

    bearer = _extract_bearer_token(authorization)
    if bearer and bearer.startswith("1ntegr_live_"):
        user = await asyncio.to_thread(_verify_api_key_sync, bearer)
        if not user:
            raise HTTPException(status_code=401, detail="Invalid, revoked, or unapproved API key.")
    else:
        user = await verify_supabase_user(authorization, required=enforce)
        if not user:
            return None

    profile = await asyncio.to_thread(
        _ensure_and_reset_profile_sync, user["id"], user["email"], user.get("workspace_name", "")
    )
    plan = profile["plan"]
    limit = PLAN_CATALOG[plan]["scan_limit"]
    used = int(profile.get("scans_used_month", 0) or 0)

    if plan != "premium" and used >= limit:
        raise HTTPException(
            status_code=402,
            detail={
                "code": "QUOTA_EXCEEDED",
                "message": f"Monthly scan quota reached ({used}/{limit}). Upgrade to Pro or Premium to continue.",
                "plan": plan,
                "scans_used": used,
                "scan_limit": limit,
            },
        )
    return profile


async def record_user_scan_usage(
    profile: Optional[Dict[str, Any]],
    prompt: str,
    location_name: str,
    h3_cell: str,
) -> Optional[int]:
    """Increments `profiles.scans_used_month` and inserts an audit row into `scan_logs`."""
    if not profile or not profile.get("id"):
        return None
    sb = get_supabase_admin()
    if sb is None:
        return None

    def _write_sync() -> int:
        uid = profile["id"]
        cur = _ensure_and_reset_profile_sync(uid, profile.get("email", ""))
        next_used = int(cur.get("scans_used_month", 0) or 0) + 1
        sb.table("profiles").update({
            "scans_used_month": next_used,
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }).eq("id", uid).execute()
        sb.table("scan_logs").insert({
            "user_id": uid,
            "prompt": (prompt or "")[:500],
            "location_name": (location_name or "")[:200],
            "h3_cell": (h3_cell or "")[:64],
        }).execute()
        return next_used

    try:
        return await asyncio.to_thread(_write_sync)
    except Exception as e:
        logger.warning(f"Failed to record scan usage in Supabase: {e}")
        return None


async def _get_live_usd_ngn_rate() -> float:
    global _NGN_FX_CACHE
    now = time.time()
    if _NGN_FX_CACHE[1] > 0 and (now - _NGN_FX_CACHE[0]) < 1800:
        return _NGN_FX_CACHE[1]

    fallback_rate = float(os.getenv("PAYSTACK_NGN_RATE", "1500") or 1500)
    try:
        async with httpx.AsyncClient(timeout=4.0) as client:
            r = await client.get("https://open.er-api.com/v6/latest/USD")
            if r.status_code == 200:
                rate = float(r.json().get("rates", {}).get("NGN") or 0.0)
                if rate > 500:
                    _NGN_FX_CACHE = (now, rate)
                    return rate
    except Exception:
        pass
    return fallback_rate


def _validate_coupon_sync(raw_code: str) -> Dict[str, Any]:
    code = (raw_code or "").strip().upper()
    if not code:
        return {"valid": False, "message": "Enter a coupon code."}

    sb = get_supabase_admin()
    if sb is None:
        return {"valid": False, "message": "Coupon validation service unavailable."}

    res = sb.table("coupons").select("*").eq("code", code).limit(1).execute()
    rows = res.data or []
    if not rows:
        return {"valid": False, "message": "Invalid coupon code."}

    row = rows[0]
    if not row.get("active"):
        return {"valid": False, "message": "This coupon is no longer active."}

    expires_at = row.get("expires_at")
    if expires_at:
        try:
            exp_dt = datetime.fromisoformat(str(expires_at).replace("Z", "+00:00"))
            if exp_dt <= datetime.now(timezone.utc):
                return {"valid": False, "message": "This coupon has expired."}
        except Exception:
            pass

    max_r = int(row.get("max_redemptions", 200) or 200)
    cur_r = int(row.get("current_redemptions", 0) or 0)
    if cur_r >= max_r:
        return {"valid": False, "message": "Early-access coupon limit (200 slots) has been reached."}

    return {
        "valid": True,
        "code": row["code"],
        "discount_pct": int(row.get("discount_pct", 30) or 30),
        "remaining_slots": max(0, max_r - cur_r),
    }


async def _compute_server_plan_pricing(
    raw_plan: str,
    raw_cycle: str,
    raw_coupon: Optional[str],
) -> Tuple[str, str, float, Optional[str]]:
    """Server-authoritative plan pricing & coupon calculation shared by Paystack and Flutterwave."""
    plan_id = (raw_plan or "").strip().lower()
    if plan_id not in ("pro", "premium"):
        raise HTTPException(status_code=400, detail="Select 'pro' or 'premium' to start checkout.")

    cycle = "yearly" if (raw_cycle or "").strip().lower() == "yearly" else "monthly"
    plan_cfg = PLAN_CATALOG[plan_id]
    base_usd = (plan_cfg["yearly_monthly_usd"] * 12.0) if cycle == "yearly" else plan_cfg["monthly_usd"]

    applied_coupon_code: Optional[str] = None
    discount_pct = 0
    if raw_coupon and raw_coupon.strip():
        c_check = await asyncio.to_thread(_validate_coupon_sync, raw_coupon)
        if not c_check.get("valid"):
            raise HTTPException(status_code=400, detail=c_check.get("message", "Invalid coupon code."))
        applied_coupon_code = c_check["code"]
        discount_pct = int(c_check["discount_pct"])

    final_usd = round(base_usd * (1.0 - discount_pct / 100.0), 2)
    return plan_id, cycle, final_usd, applied_coupon_code


from fastapi import BackgroundTasks
try:
    from .payment_receipt_email import send_payment_receipt_email
except ImportError:
    from engine.payment_receipt_email import send_payment_receipt_email


def _fulfill_paystack_charge_sync(
    user_id: str,
    email: str,
    plan: str,
    reference: str,
    coupon_code: Optional[str] = None,
    customer_code: Optional[str] = None,
    subscription_code: Optional[str] = None,
) -> Dict[str, Any]:
    """Shared Supabase plan fulfillment helper used by both Paystack and Flutterwave."""
    sb = get_supabase_admin()
    if sb is None:
        raise RuntimeError("Supabase client unavailable")

    plan_clean = plan if plan in ("pro", "premium") else "pro"
    _ensure_and_reset_profile_sync(user_id, email)

    if coupon_code:
        try:
            sb.rpc("redeem_coupon_atomic", {
                "p_code": coupon_code.strip().upper(),
                "p_user_id": user_id,
                "p_payment_ref": reference,
            }).execute()
        except Exception as e:
            logger.warning(f"Coupon redemption RPC warning ({coupon_code}): {e}")

    update_fields: Dict[str, Any] = {
        "plan": plan_clean,
        "subscription_status": "active",
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    if customer_code:
        update_fields["paystack_customer_code"] = customer_code
    if subscription_code:
        update_fields["paystack_subscription_code"] = subscription_code

    sb.table("profiles").update(update_fields).eq("id", user_id).execute()
    return _ensure_and_reset_profile_sync(user_id, email)


async def _init_paystack_session(
    user: Dict[str, str],
    plan_id: str,
    cycle: str,
    final_usd: float,
    applied_coupon_code: Optional[str],
    callback_origin: Optional[str],
    force_currency: Optional[str] = None,
) -> Dict[str, Any]:
    paystack_secret = os.getenv("PAYSTACK_SECRET_KEY", "").strip()
    if not paystack_secret:
        raise HTTPException(status_code=503, detail="PAYSTACK_SECRET_KEY is not configured on the backend.")

    paystack_currency = (force_currency or os.getenv("PAYSTACK_CURRENCY", "NGN")).strip().upper()
    if paystack_currency == "USD":
        charge_amount = final_usd
        fx_used = 1.0
    else:
        paystack_currency = "NGN"
        fx_used = await _get_live_usd_ngn_rate()
        charge_amount = round(final_usd * fx_used, 2)

    amount_subunit = max(100, int(round(charge_amount * 100)))
    frontend_origin = (callback_origin or os.getenv("FRONTEND_APP_URL", "http://localhost:5173")).rstrip("/")
    callback_url = f"{frontend_origin}/?paystack_callback=1"

    body = {
        "email": user["email"],
        "amount": amount_subunit,
        "currency": paystack_currency,
        "callback_url": callback_url,
        "metadata": {
            "user_id": user["id"],
            "plan": plan_id,
            "billing_cycle": cycle,
            "coupon_code": applied_coupon_code or "",
            "usd_amount": final_usd,
            "fx_rate": fx_used,
        },
    }

    async with httpx.AsyncClient(timeout=12.0) as client:
        r = await client.post(
            "https://api.paystack.co/transaction/initialize",
            headers={
                "Authorization": f"Bearer {paystack_secret}",
                "Content-Type": "application/json",
            },
            json=body,
        )
        data = r.json() if r.content else {}
        if r.status_code != 200 or not data.get("status"):
            err_msg = data.get("message") or f"Paystack initialize failed (HTTP {r.status_code})"
            logger.error(f"Paystack init error: {err_msg}")
            raise HTTPException(status_code=502, detail=err_msg)

        tx_data = data.get("data") or {}
        return {
            "gateway": "paystack",
            "authorization_url": tx_data.get("authorization_url"),
            "access_code": tx_data.get("access_code"),
            "reference": tx_data.get("reference"),
            "currency": paystack_currency,
            "amount_display": charge_amount,
            "usd_amount": final_usd,
        }


async def _init_flutterwave_session(
    user: Dict[str, str],
    plan_id: str,
    cycle: str,
    final_usd: float,
    applied_coupon_code: Optional[str],
    callback_origin: Optional[str],
) -> Dict[str, Any]:
    flw_secret = _get_flw_secret_key()
    if not flw_secret:
        raise HTTPException(status_code=503, detail="FLW_SECRET_KEY is not configured on the backend.")

    frontend_origin = (callback_origin or os.getenv("FRONTEND_APP_URL", "http://localhost:5173")).rstrip("/")
    redirect_url = f"{frontend_origin}/?flw_callback=1"
    tx_ref = f"1ntegr_flw_{plan_id}_{cycle}_{uuid.uuid4().hex[:12]}"

    body = {
        "tx_ref": tx_ref,
        "amount": final_usd,
        "currency": "USD",
        "redirect_url": redirect_url,
        "payment_options": "card,applepay,googlepay",
        "customer": {
            "email": user["email"],
            "name": user.get("workspace_name") or user["email"],
        },
        "meta": {
            "user_id": user["id"],
            "plan": plan_id,
            "billing_cycle": cycle,
            "coupon_code": applied_coupon_code or "",
            "usd_amount": final_usd,
        },
        "customizations": {
            "title": "1ntegr",
            "description": f"1ntegr {plan_id.upper()} Plan ({'Annual' if cycle == 'yearly' else 'Monthly'})",
            "logo": f"{frontend_origin}/favicon-192x192.png",
        },
    }

    async with httpx.AsyncClient(timeout=14.0) as client:
        r = await client.post(
            "https://api.flutterwave.com/v3/payments",
            headers={
                "Authorization": f"Bearer {flw_secret}",
                "Content-Type": "application/json",
            },
            json=body,
        )
        data = r.json() if r.content else {}
        link = (data.get("data") or {}).get("link")
        if r.status_code != 200 or data.get("status") != "success" or not link:
            err_msg = data.get("message") or f"Flutterwave initialize failed (HTTP {r.status_code})"
            logger.error(f"Flutterwave init error: {err_msg}")
            raise HTTPException(status_code=502, detail=err_msg)

        return {
            "gateway": "flutterwave",
            "authorization_url": link,
            "reference": tx_ref,
            "currency": "USD",
            "amount_display": final_usd,
            "usd_amount": final_usd,
        }


async def _fetch_flutterwave_transaction(transaction_id: str) -> Dict[str, Any]:
    flw_secret = _get_flw_secret_key()
    if not flw_secret:
        raise HTTPException(status_code=503, detail="FLW_SECRET_KEY missing.")

    clean_id = str(transaction_id or "").strip()
    if not clean_id:
        raise HTTPException(status_code=400, detail="Missing Flutterwave transaction_id.")

    async with httpx.AsyncClient(timeout=14.0) as client:
        r = await client.get(
            f"https://api.flutterwave.com/v3/transactions/{clean_id}/verify",
            headers={"Authorization": f"Bearer {flw_secret}"},
        )
        data = r.json() if r.content else {}
        if r.status_code != 200 or data.get("status") != "success":
            raise HTTPException(
                status_code=400,
                detail=data.get("message") or "Unable to verify Flutterwave payment.",
            )
        return data.get("data") or {}


def _extract_flw_meta(tx: Dict[str, Any]) -> Tuple[str, str, str, Optional[str], Optional[float]]:
    meta = tx.get("meta") if isinstance(tx.get("meta"), dict) else {}
    tx_ref = str(tx.get("tx_ref") or "")
    ref_parts = tx_ref.split("_")
    fallback_plan = ref_parts[2] if len(ref_parts) >= 4 and ref_parts[2] in ("pro", "premium") else "pro"
    fallback_cycle = ref_parts[3] if len(ref_parts) >= 4 and ref_parts[3] in ("monthly", "yearly") else "monthly"

    uid = str(meta.get("user_id") or "").strip()
    plan = str(meta.get("plan") or fallback_plan).strip().lower()
    if plan not in ("pro", "premium"):
        plan = "pro"
    cycle = str(meta.get("billing_cycle") or fallback_cycle).strip().lower()
    if cycle not in ("monthly", "yearly"):
        cycle = "monthly"
    coupon_code = str(meta.get("coupon_code") or "").strip() or None
    usd_amt = meta.get("usd_amount")
    try:
        usd_val = float(usd_amt) if usd_amt is not None else float(tx.get("amount") or 0.0)
    except (TypeError, ValueError):
        usd_val = float(tx.get("amount") or 0.0)
    return uid, plan, cycle, coupon_code, usd_val


# ============================================================================
# PYDANTIC REQUEST SCHEMAS
# ============================================================================
class CouponValidateRequest(BaseModel):
    code: str = Field(..., min_length=2, max_length=40)


class PaystackInitRequest(BaseModel):
    plan: str = Field(..., description="'pro' or 'premium'")
    billing_cycle: str = Field(default="monthly", description="'monthly' or 'yearly'")
    coupon_code: Optional[str] = None
    callback_url: Optional[str] = None


class CheckoutInitRequest(BaseModel):
    plan: str = Field(..., description="'pro' or 'premium'")
    billing_cycle: str = Field(default="monthly", description="'monthly' or 'yearly'")
    coupon_code: Optional[str] = None
    currency: str = Field(default="USD", description="'NGN' (Paystack) or 'USD' (Flutterwave)")
    callback_url: Optional[str] = None


class ApiAccessSubmission(BaseModel):
    orgName: str = Field(default="")
    contactEmail: str = Field(..., min_length=4)
    useCase: str = Field(default="")
    expectedVolume: str = Field(default="")
    requestId: Optional[str] = None


class ApiActivateRequest(BaseModel):
    grant_code: str = Field(..., min_length=6)
    request_id: Optional[str] = None


# ============================================================================
# ROUTES
# ============================================================================
@billing_router.get("/me")
async def get_billing_profile(authorization: Optional[str] = Header(default=None)):
    """Returns authenticated user's live plan, monthly scan count, and API access approval status."""
    user = await verify_supabase_user(authorization, required=True)
    profile = await asyncio.to_thread(
        _ensure_and_reset_profile_sync, user["id"], user["email"], user.get("workspace_name", "")
    )

    def _get_api_status_sync() -> Dict[str, Any]:
        sb = get_supabase_admin()
        r = (
            sb.table("api_access_requests")
            .select("id, status, company, email, use_case, created_at")
            .eq("user_id", user["id"])
            .order("created_at", desc=True)
            .limit(1)
            .execute()
        )
        rows = r.data or []
        if not rows:
            return {"status": "locked"}
        row = rows[0]
        return {
            "status": row.get("status", "pending"),
            "requestId": f"REQ-{row['id']}",
            "orgName": row.get("company", ""),
            "contactEmail": row.get("email", ""),
            "useCase": row.get("use_case", ""),
        }

    api_access = await asyncio.to_thread(_get_api_status_sync)
    return {
        "user_id": profile["id"],
        "email": profile["email"],
        "workspace_name": profile.get("workspace_name", ""),
        "plan": profile["plan"],
        "subscription_status": profile.get("subscription_status", "inactive"),
        "scans_used": int(profile.get("scans_used_month", 0) or 0),
        "scan_limit": int(profile["scan_limit"]),
        "month_key": profile.get("quota_month_key", _current_month_key()),
        "api_access": api_access,
        "gateways": {
            "paystack_ngn": bool(os.getenv("PAYSTACK_SECRET_KEY", "").strip()),
            "flutterwave_usd": bool(_get_flw_secret_key()),
        },
    }


@billing_router.post("/validate-coupon")
async def validate_coupon(payload: CouponValidateRequest):
    """Validates promo codes (e.g. 1NTEGR30) live against Supabase `coupons` table."""
    return await asyncio.to_thread(_validate_coupon_sync, payload.code)


@billing_router.post("/checkout/initialize")
async def initialize_unified_checkout(
    payload: CheckoutInitRequest,
    authorization: Optional[str] = Header(default=None),
):
    """
    Unified Dual-Gateway Checkout Router:
    - currency='NGN' -> Paystack (Nigeria NGN checkout)
    - currency='USD' -> Flutterwave (Global USD checkout), falling back to Paystack if FLW_SECRET_KEY is unset.
    """
    user = await verify_supabase_user(authorization, required=True)
    plan_id, cycle, final_usd, applied_coupon_code = await _compute_server_plan_pricing(
        payload.plan, payload.billing_cycle, payload.coupon_code
    )

    requested_curr = (payload.currency or "USD").strip().upper()
    if requested_curr == "NGN":
        return await _init_paystack_session(
            user=user,
            plan_id=plan_id,
            cycle=cycle,
            final_usd=final_usd,
            applied_coupon_code=applied_coupon_code,
            callback_origin=payload.callback_url,
            force_currency="NGN",
        )

    if _get_flw_secret_key():
        return await _init_flutterwave_session(
            user=user,
            plan_id=plan_id,
            cycle=cycle,
            final_usd=final_usd,
            applied_coupon_code=applied_coupon_code,
            callback_origin=payload.callback_url,
        )

    logger.warning("FLW_SECRET_KEY not set — falling back USD checkout to Paystack.")
    return await _init_paystack_session(
        user=user,
        plan_id=plan_id,
        cycle=cycle,
        final_usd=final_usd,
        applied_coupon_code=applied_coupon_code,
        callback_origin=payload.callback_url,
    )


@billing_router.post("/paystack/initialize")
async def initialize_paystack_checkout(
    payload: PaystackInitRequest,
    authorization: Optional[str] = Header(default=None),
):
    """Creates a server-priced Paystack checkout session with validated 30% coupon discount."""
    user = await verify_supabase_user(authorization, required=True)
    plan_id, cycle, final_usd, applied_coupon_code = await _compute_server_plan_pricing(
        payload.plan, payload.billing_cycle, payload.coupon_code
    )
    return await _init_paystack_session(
        user=user,
        plan_id=plan_id,
        cycle=cycle,
        final_usd=final_usd,
        applied_coupon_code=applied_coupon_code,
        callback_origin=payload.callback_url,
    )


@billing_router.get("/paystack/verify")
async def verify_paystack_transaction(
    reference: str,
    background_tasks: BackgroundTasks,
    authorization: Optional[str] = Header(default=None),
):
    """Directly verifies a Paystack transaction reference after redirect and upgrades the user immediately."""
    user = await verify_supabase_user(authorization, required=True)
    paystack_secret = os.getenv("PAYSTACK_SECRET_KEY", "").strip()
    if not paystack_secret:
        raise HTTPException(status_code=503, detail="PAYSTACK_SECRET_KEY missing.")

    async with httpx.AsyncClient(timeout=12.0) as client:
        r = await client.get(
            f"https://api.paystack.co/transaction/verify/{reference.strip()}",
            headers={"Authorization": f"Bearer {paystack_secret}"},
        )
        data = r.json() if r.content else {}
        if r.status_code != 200 or not data.get("status"):
            raise HTTPException(status_code=400, detail=data.get("message") or "Unable to verify Paystack payment.")

        tx = data.get("data") or {}
        if tx.get("status") != "success":
            raise HTTPException(status_code=400, detail=f"Payment status is '{tx.get('status')}', not success.")

        meta = tx.get("metadata") or {}
        meta_uid = str(meta.get("user_id") or "")
        if meta_uid and meta_uid != user["id"]:
            raise HTTPException(status_code=403, detail="Transaction does not belong to the signed-in account.")

        plan = str(meta.get("plan") or "pro")
        coupon_code = str(meta.get("coupon_code") or "").strip() or None
        customer_code = str((tx.get("customer") or {}).get("customer_code") or "") or None

        profile = await asyncio.to_thread(
            _fulfill_paystack_charge_sync,
            user["id"],
            user["email"],
            plan,
            reference.strip(),
            coupon_code,
            customer_code,
            None,
        )
        ps_customer = tx.get("customer") or {}
        ps_name = " ".join(
            p for p in (
                str(ps_customer.get("first_name") or "").strip(),
                str(ps_customer.get("last_name") or "").strip(),
            ) if p
        ).strip()
        ps_id = str(tx.get("id") or "").strip()
        ps_ref = reference.strip()
        background_tasks.add_task(
            send_payment_receipt_email,
            to_email=str(ps_customer.get("email") or user["email"]).strip(),
            reference=ps_ref,
            receipt_number=f"1NT-PS-{ps_id}" if ps_id else f"1NT-PS-{ps_ref[-8:].upper()}",
            plan=profile["plan"],
            billing_cycle=str(meta.get("billing_cycle") or "monthly"),
            amount=float(tx.get("amount") or 0.0) / 100.0,
            currency=str(tx.get("currency") or "NGN").strip().upper(),
            payment_channel=str(tx.get("channel") or "Card").strip(),
            customer_name=ps_name,
            coupon_code=coupon_code,
            gateway="paystack",
        )
        return {
            "verified": True,
            "gateway": "paystack",
            "reference": reference.strip(),
            "plan": profile["plan"],
            "scan_limit": profile["scan_limit"],
            "scans_used": int(profile.get("scans_used_month", 0) or 0),
            "usd_amount": meta.get("usd_amount"),
            "billing_cycle": meta.get("billing_cycle", "monthly"),
            "coupon_code": coupon_code,
        }


@billing_router.post("/paystack/webhook")
async def handle_paystack_webhook(request: Request, background_tasks: BackgroundTasks):
    """Receives Paystack server-to-server events, validates HMAC-SHA512 signature, and syncs Supabase."""
    paystack_secret = os.getenv("PAYSTACK_SECRET_KEY", "").strip()
    if not paystack_secret:
        raise HTTPException(status_code=503, detail="PAYSTACK_SECRET_KEY missing.")

    raw_body = await request.body()
    sig_header = request.headers.get("x-paystack-signature", "").strip()
    expected_sig = hmac.new(paystack_secret.encode("utf-8"), raw_body, hashlib.sha512).hexdigest()
    if not sig_header or not hmac.compare_digest(sig_header, expected_sig):
        raise HTTPException(status_code=401, detail="Invalid Paystack webhook signature.")

    event_payload = json.loads(raw_body.decode("utf-8") or "{}")
    event_type = str(event_payload.get("event") or "")
    tx = event_payload.get("data") or {}

    if event_type == "charge.success":
        meta = tx.get("metadata") or {}
        uid = str(meta.get("user_id") or "").strip()
        email = str((tx.get("customer") or {}).get("email") or "").strip()
        plan = str(meta.get("plan") or "pro")
        ref = str(tx.get("reference") or "").strip()
        coupon_code = str(meta.get("coupon_code") or "").strip() or None
        customer_code = str((tx.get("customer") or {}).get("customer_code") or "") or None
        if uid and ref:
            await asyncio.to_thread(
                _fulfill_paystack_charge_sync,
                uid,
                email,
                plan,
                ref,
                coupon_code,
                customer_code,
                None,
            )
            logger.info(f"✅ Paystack webhook activated '{plan}' for user {uid} (ref={ref})")
            ps_customer = tx.get("customer") or {}
            ps_name = " ".join(
                p for p in (
                    str(ps_customer.get("first_name") or "").strip(),
                    str(ps_customer.get("last_name") or "").strip(),
                ) if p
            ).strip()
            ps_id = str(tx.get("id") or "").strip()
            background_tasks.add_task(
                send_payment_receipt_email,
                to_email=email,
                reference=ref,
                receipt_number=f"1NT-PS-{ps_id}" if ps_id else f"1NT-PS-{ref[-8:].upper()}",
                plan=plan,
                billing_cycle=str(meta.get("billing_cycle") or "monthly"),
                amount=float(tx.get("amount") or 0.0) / 100.0,
                currency=str(tx.get("currency") or "NGN").strip().upper(),
                payment_channel=str(tx.get("channel") or "Card").strip(),
                customer_name=ps_name,
                coupon_code=coupon_code,
                gateway="paystack",
            )

    elif event_type in ("subscription.disable", "subscription.not_renew"):
        customer_code = str((tx.get("customer") or {}).get("customer_code") or "").strip()
        sb = get_supabase_admin()
        if sb and customer_code:
            def _downgrade():
                sb.table("profiles").update({
                    "plan": "free",
                    "subscription_status": "canceled",
                    "updated_at": datetime.now(timezone.utc).isoformat(),
                }).eq("paystack_customer_code", customer_code).execute()
            await asyncio.to_thread(_downgrade)
            logger.info(f"🔻 Paystack webhook downgraded customer {customer_code} to free")

    return {"received": True}


@billing_router.post("/flutterwave/initialize")
async def initialize_flutterwave_checkout(
    payload: PaystackInitRequest,
    authorization: Optional[str] = Header(default=None),
):
    """Creates a server-priced Flutterwave USD checkout session with validated coupon discount."""
    user = await verify_supabase_user(authorization, required=True)
    plan_id, cycle, final_usd, applied_coupon_code = await _compute_server_plan_pricing(
        payload.plan, payload.billing_cycle, payload.coupon_code
    )
    return await _init_flutterwave_session(
        user=user,
        plan_id=plan_id,
        cycle=cycle,
        final_usd=final_usd,
        applied_coupon_code=applied_coupon_code,
        callback_origin=payload.callback_url,
    )


@billing_router.get("/flutterwave/verify")
async def verify_flutterwave_transaction(
    transaction_id: str,
    background_tasks: BackgroundTasks,
    tx_ref: Optional[str] = None,
    authorization: Optional[str] = Header(default=None),
):
    """Verifies a Flutterwave USD transaction after redirect and upgrades the user immediately."""
    user = await verify_supabase_user(authorization, required=True)
    tx = await _fetch_flutterwave_transaction(transaction_id)

    status = str(tx.get("status") or "").strip().lower()
    if status != "successful":
        raise HTTPException(status_code=400, detail=f"Flutterwave payment status is '{status}', not successful.")

    verified_ref = str(tx.get("tx_ref") or "").strip()
    if tx_ref and verified_ref and verified_ref != tx_ref.strip():
        raise HTTPException(status_code=400, detail="Transaction reference mismatch.")

    meta_uid, plan, cycle, coupon_code, usd_amount = _extract_flw_meta(tx)
    if meta_uid and meta_uid != user["id"]:
        raise HTTPException(status_code=403, detail="Transaction does not belong to the signed-in account.")

    charged_currency = str(tx.get("currency") or "").strip().upper()
    charged_amount = float(tx.get("amount") or 0.0)
    if charged_currency == "USD" and usd_amount and charged_amount + 0.05 < float(usd_amount):
        raise HTTPException(status_code=400, detail="Charged amount is less than expected plan price.")

    ref_to_record = verified_ref or f"flw_{transaction_id.strip()}"
    profile = await asyncio.to_thread(
        _fulfill_paystack_charge_sync,
        user["id"],
        user["email"],
        plan,
        ref_to_record,
        coupon_code,
        None,
        None,
    )
    flw_customer = tx.get("customer") or {}
    flw_id = str(tx.get("id") or transaction_id.strip()).strip()
    background_tasks.add_task(
        send_payment_receipt_email,
        to_email=str(flw_customer.get("email") or user["email"]).strip(),
        reference=ref_to_record,
        receipt_number=f"1NT-FLW-{flw_id}" if flw_id else f"1NT-FLW-{ref_to_record[-8:].upper()}",
        plan=profile["plan"],
        billing_cycle=str(cycle or "monthly"),
        amount=charged_amount,
        currency=charged_currency or "USD",
        payment_channel=str(tx.get("payment_type") or "Card").strip(),
        customer_name=str(flw_customer.get("name") or "").strip(),
        coupon_code=coupon_code,
        gateway="flutterwave",
    )
    return {
        "verified": True,
        "gateway": "flutterwave",
        "reference": ref_to_record,
        "plan": profile["plan"],
        "scan_limit": profile["scan_limit"],
        "scans_used": int(profile.get("scans_used_month", 0) or 0),
        "usd_amount": usd_amount,
        "billing_cycle": cycle,
        "coupon_code": coupon_code,
    }


@billing_router.post("/flutterwave/webhook")
async def handle_flutterwave_webhook(request: Request, background_tasks: BackgroundTasks):
    """
    Receives Flutterwave webhooks (supports both v3 `verif-hash` and v4 `flutterwave-signature`),
    re-queries the Flutterwave Verify API, and activates the user's plan in Supabase.
    """
    secret_hash = _get_flw_secret_hash()
    if not secret_hash:
        raise HTTPException(status_code=503, detail="FLW_SECRET_HASH missing.")

    raw_body = await request.body()
    verif_hash = request.headers.get("verif-hash", "").strip()
    v4_sig = request.headers.get("flutterwave-signature", "").strip()

    is_valid = False
    if verif_hash and hmac.compare_digest(verif_hash, secret_hash):
        is_valid = True
    elif v4_sig:
        expected_v4 = base64.b64encode(
            hmac.new(secret_hash.encode("utf-8"), raw_body, hashlib.sha256).digest()
        ).decode("utf-8")
        if hmac.compare_digest(v4_sig, expected_v4):
            is_valid = True

    if not is_valid:
        raise HTTPException(status_code=401, detail="Invalid Flutterwave webhook signature.")

    event_payload = json.loads(raw_body.decode("utf-8") or "{}")
    event_type = str(event_payload.get("event") or event_payload.get("type") or "").strip().lower()
    data_obj = event_payload.get("data") or {}

    if event_type in ("charge.completed", "charge.succeeded"):
        tx_id = data_obj.get("id")
        if tx_id is not None:
            try:
                verified_tx = await _fetch_flutterwave_transaction(str(tx_id))
                if str(verified_tx.get("status") or "").strip().lower() == "successful":
                    uid, plan, _cycle, coupon_code, _usd = _extract_flw_meta(verified_tx)
                    email = str((verified_tx.get("customer") or {}).get("email") or "").strip()
                    ref = str(verified_tx.get("tx_ref") or f"flw_{tx_id}").strip()
                    if uid and ref:
                        await asyncio.to_thread(
                            _fulfill_paystack_charge_sync,
                            uid,
                            email,
                            plan,
                            ref,
                            coupon_code,
                            None,
                            None,
                        )
                        logger.info(f"✅ Flutterwave webhook activated '{plan}' for user {uid} (ref={ref})")
                        flw_customer = verified_tx.get("customer") or {}
                        flw_id = str(verified_tx.get("id") or tx_id).strip()
                        background_tasks.add_task(
                            send_payment_receipt_email,
                            to_email=email,
                            reference=ref,
                            receipt_number=f"1NT-FLW-{flw_id}",
                            plan=plan,
                            billing_cycle=str(_cycle or "monthly"),
                            amount=float(verified_tx.get("amount") or 0.0),
                            currency=str(verified_tx.get("currency") or "USD").strip().upper(),
                            payment_channel=str(verified_tx.get("payment_type") or "Card").strip(),
                            customer_name=str(flw_customer.get("name") or "").strip(),
                            coupon_code=coupon_code,
                            gateway="flutterwave",
                        )
            except Exception as e:
                logger.error(f"Flutterwave webhook verification error (tx_id={tx_id}): {e}")

    return {"received": True}


@billing_router.post("/api-request")
async def submit_api_access_request(
    payload: ApiAccessSubmission,
    authorization: Optional[str] = Header(default=None),
):
    """Logs an Enterprise API access request in Supabase `api_access_requests`."""
    user = await verify_supabase_user(authorization, required=False)
    sb = get_supabase_admin()
    if sb is None:
        raise HTTPException(status_code=503, detail="Supabase unavailable.")

    def _insert_sync():
        row = {
            "user_id": user["id"] if user else None,
            "email": payload.contactEmail.strip(),
            "company": payload.orgName.strip(),
            "use_case": f"{payload.useCase.strip()} | Est: {payload.expectedVolume.strip()}".strip(" |"),
            "status": "pending",
        }
        res = sb.table("api_access_requests").insert(row).execute()
        created = (res.data or [{}])[0]
        return f"REQ-{created.get('id', int(time.time()))}"

    req_id = await asyncio.to_thread(_insert_sync)
    return {"status": "pending", "request_id": req_id}


@billing_router.post("/api-activate")
async def activate_api_grant_code(
    payload: ApiActivateRequest,
    authorization: Optional[str] = Header(default=None),
):
    """Validates a founder-issued `approval_code` strictly against Supabase `api_access_requests`."""
    user = await verify_supabase_user(authorization, required=True)
    sb = get_supabase_admin()
    if sb is None:
        raise HTTPException(status_code=503, detail="Supabase unavailable.")

    code = payload.grant_code.strip()

    def _verify_sync() -> bool:
        res = (
            sb.table("api_access_requests")
            .select("*")
            .eq("approval_code", code)
            .eq("status", "approved")
            .limit(1)
            .execute()
        )
        rows = res.data or []
        if not rows:
            return False
        row = rows[0]
        if not row.get("user_id"):
            sb.table("api_access_requests").update({"user_id": user["id"]}).eq("id", row["id"]).execute()
        return True

    approved = await asyncio.to_thread(_verify_sync)
    if not approved:
        raise HTTPException(status_code=403, detail="Invalid or unapproved activation code.")
    return {"approved": True}


def _verify_api_key_sync(raw_key: str) -> Optional[Dict[str, Any]]:
    sb = get_supabase_admin()
    if sb is None:
        return None
    key_hash = hashlib.sha256(raw_key.encode("utf-8")).hexdigest()
    res = (
        sb.table("user_api_keys")
        .select("id, user_id, name, key_prefix, is_active")
        .eq("key_hash", key_hash)
        .eq("is_active", True)
        .limit(1)
        .execute()
    )
    rows = res.data or []
    if not rows:
        return None
    key_row = rows[0]
    user_id = str(key_row["user_id"])

    acc = (
        sb.table("api_access_requests")
        .select("id")
        .eq("user_id", user_id)
        .eq("status", "approved")
        .limit(1)
        .execute()
    )
    if not (acc.data or []):
        return None

    sb.table("user_api_keys").update({
        "last_used_at": datetime.now(timezone.utc).isoformat()
    }).eq("id", key_row["id"]).execute()

    prof_res = sb.table("profiles").select("email, workspace_name").eq("id", user_id).limit(1).execute()
    prof_row = (prof_res.data or [{}])[0]
    return {
        "id": user_id,
        "email": str(prof_row.get("email") or ""),
        "workspace_name": str(prof_row.get("workspace_name") or ""),
        "api_key_id": str(key_row["id"]),
    }


class ApiKeyCreateRequest(BaseModel):
    name: str = Field(default="Production Node", min_length=1, max_length=80)


def _user_has_approved_api_access_sync(user_id: str) -> bool:
    sb = get_supabase_admin()
    if sb is None:
        return False
    res = (
        sb.table("api_access_requests")
        .select("id")
        .eq("user_id", user_id)
        .eq("status", "approved")
        .limit(1)
        .execute()
    )
    return bool(res.data)


@billing_router.get("/keys")
async def list_user_api_keys(authorization: Optional[str] = Header(default=None)):
    """Lists active API keys (masked prefixes only) for the authenticated user."""
    user = await verify_supabase_user(authorization, required=True)
    sb = get_supabase_admin()
    if sb is None:
        raise HTTPException(status_code=503, detail="Supabase unavailable.")

    def _fetch_sync():
        res = (
            sb.table("user_api_keys")
            .select("id, name, key_prefix, is_active, created_at, last_used_at")
            .eq("user_id", user["id"])
            .eq("is_active", True)
            .order("created_at", desc=True)
            .execute()
        )
        return res.data or []

    keys = await asyncio.to_thread(_fetch_sync)
    return {"keys": keys}


@billing_router.post("/keys")
async def create_user_api_key(
    payload: ApiKeyCreateRequest,
    authorization: Optional[str] = Header(default=None),
):
    """Mints a unique `1ntegr_live_...` API key, stores SHA-256 hash in Supabase, and returns raw token once."""
    user = await verify_supabase_user(authorization, required=True)
    sb = get_supabase_admin()
    if sb is None:
        raise HTTPException(status_code=503, detail="Supabase unavailable.")

    approved = await asyncio.to_thread(_user_has_approved_api_access_sync, user["id"])
    if not approved:
        raise HTTPException(status_code=403, detail="Enterprise API access approval required before minting keys.")

    clean_name = payload.name.strip() or "Production Node"

    def _mint_sync() -> Dict[str, Any]:
        existing = (
            sb.table("user_api_keys")
            .select("id")
            .eq("user_id", user["id"])
            .eq("is_active", True)
            .execute()
        )
        if len(existing.data or []) >= 10:
            raise HTTPException(status_code=400, detail="Maximum of 10 active API keys reached. Revoke an unused key first.")

        for _ in range(5):
            raw_token = f"1ntegr_live_{secrets.token_hex(24)}"
            key_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
            key_prefix = f"{raw_token[:16]}...{raw_token[-4:]}"
            try:
                res = (
                    sb.table("user_api_keys")
                    .insert({
                        "user_id": user["id"],
                        "name": clean_name,
                        "key_prefix": key_prefix,
                        "key_hash": key_hash,
                        "is_active": True,
                    })
                    .execute()
                )
                row = (res.data or [{}])[0]
                return {
                    "id": row.get("id"),
                    "name": row.get("name", clean_name),
                    "key_prefix": row.get("key_prefix", key_prefix),
                    "token": raw_token,
                    "is_active": True,
                    "created_at": row.get("created_at") or datetime.now(timezone.utc).isoformat(),
                    "last_used_at": None,
                }
            except Exception as exc:
                if "duplicate" in str(exc).lower() or "unique" in str(exc).lower():
                    continue
                raise
        raise HTTPException(status_code=500, detail="Key generation collision retry exhausted.")

    created = await asyncio.to_thread(_mint_sync)
    return {"key": created}


@billing_router.delete("/keys/{key_id}")
async def revoke_user_api_key(
    key_id: str,
    authorization: Optional[str] = Header(default=None),
):
    """Revokes an active API key owned by the authenticated user."""
    user = await verify_supabase_user(authorization, required=True)
    sb = get_supabase_admin()
    if sb is None:
        raise HTTPException(status_code=503, detail="Supabase unavailable.")

    def _revoke_sync():
        sb.table("user_api_keys").update({"is_active": False}).eq("id", key_id).eq("user_id", user["id"]).execute()

    await asyncio.to_thread(_revoke_sync)
    return {"revoked": True, "id": key_id}


try:
    from zoneinfo import ZoneInfo
except Exception:
    ZoneInfo = None  # type: ignore


try:
    from engine.presets import PRESET_VERSION, get_preset, list_presets, resolve_mode_id
except ImportError:
    from .presets import PRESET_VERSION, get_preset, list_presets, resolve_mode_id


@billing_router.get("/presets")
async def get_business_presets():
    """Returns all personalized dashboard & export presets."""
    return {"version": PRESET_VERSION, "presets": list_presets(include_general=False)}


class PulseSettingsPayload(BaseModel):
    businessName: str = ""
    businessType: str = ""
    businessMode: str = ""
    branches: List[Dict[str, Any]] = Field(default_factory=list)
    activeBranchId: str = "branch-hq"
    notifPrefs: Dict[str, Any] = Field(default_factory=dict)


def _parse_open_hour(operating_hours: str) -> int:
    raw = str(operating_hours or "").strip()
    if ":" in raw:
        try:
            hr = int(raw.split(":", 1)[0].strip()[-2:])
            if 0 <= hr <= 23:
                return hr
        except Exception:
            pass
    return 8


@billing_router.get("/pulse-settings")
async def get_pulse_settings(authorization: Optional[str] = Header(default=None)):
    """Loads persisted Daily Pulse settings and recent server-generated pulse notifications."""
    user = await verify_supabase_user(authorization, required=True)
    sb = get_supabase_admin()
    if sb is None:
        raise HTTPException(status_code=503, detail="Supabase unavailable.")

    def _fetch_sync():
        s_res = (
            sb.table("business_pulse_settings")
            .select("*")
            .eq("user_id", user["id"])
            .limit(1)
            .execute()
        )
        n_res = (
            sb.table("pulse_notifications")
            .select("*")
            .eq("user_id", user["id"])
            .order("created_at", desc=True)
            .limit(25)
            .execute()
        )
        return (s_res.data or [None])[0], (n_res.data or [])

    settings_row, notif_rows = await asyncio.to_thread(_fetch_sync)
    if isinstance(settings_row, dict):
        mode_id = resolve_mode_id(settings_row.get("business_type"))
        settings_row = {
            **settings_row,
            "business_mode": mode_id,
            "preset": get_preset(mode_id),
        }
    return {"settings": settings_row, "notifications": notif_rows}


@billing_router.put("/pulse-settings")
async def upsert_pulse_settings(
    payload: PulseSettingsPayload,
    authorization: Optional[str] = Header(default=None),
):
    """Persists branch locations, operating hours, and notification channel preferences to Supabase."""
    user = await verify_supabase_user(authorization, required=True)
    sb = get_supabase_admin()
    if sb is None:
        raise HTTPException(status_code=503, detail="Supabase unavailable.")

    def _upsert_sync():
        existing_res = (
            sb.table("business_pulse_settings")
            .select("branches")
            .eq("user_id", user["id"])
            .limit(1)
            .execute()
        )
        existing_branches = {}
        if existing_res.data:
            for b in existing_res.data[0].get("branches") or []:
                if isinstance(b, dict) and b.get("id"):
                    existing_branches[str(b["id"])] = b

        merged_branches = []
        for b in payload.branches:
            if not isinstance(b, dict):
                continue
            bid = str(b.get("id") or "branch-hq")
            prev_b = existing_branches.get(bid, {})
            merged_b = dict(b)
            if not merged_b.get("ianaTimezone") and prev_b.get("ianaTimezone"):
                merged_b["ianaTimezone"] = prev_b["ianaTimezone"]
            if not merged_b.get("lastMorningPulseDate") and prev_b.get("lastMorningPulseDate"):
                merged_b["lastMorningPulseDate"] = prev_b["lastMorningPulseDate"]
            merged_branches.append(merged_b)

        row = {
            "user_id": user["id"],
            "business_name": payload.businessName.strip(),
            "business_type": (
                payload.businessType.strip()
                or (get_preset(payload.businessMode)["label"] if payload.businessMode.strip() else "")
            ),
            "branches": merged_branches,
            "active_branch_id": payload.activeBranchId.strip() or "branch-hq",
            "notif_prefs": payload.notifPrefs,
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }
        sb.table("business_pulse_settings").upsert(row, on_conflict="user_id").execute()
        return row

    saved = await asyncio.to_thread(_upsert_sync)
    if isinstance(saved, dict):
        mode_id = resolve_mode_id(payload.businessMode or saved.get("business_type"))
        saved = {
            **saved,
            "business_mode": mode_id,
            "preset": get_preset(mode_id),
        }
    return {"saved": True, "settings": saved}


@billing_router.post("/pulse-notifications/read")
async def mark_pulse_notifications_read(authorization: Optional[str] = Header(default=None)):
    """Marks all server-generated pulse notifications as read for the authenticated user."""
    user = await verify_supabase_user(authorization, required=True)
    sb = get_supabase_admin()
    if sb is None:
        raise HTTPException(status_code=503, detail="Supabase unavailable.")

    def _mark_sync():
        sb.table("pulse_notifications").update({"is_read": True}).eq("user_id", user["id"]).eq("is_read", False).execute()

    await asyncio.to_thread(_mark_sync)
    return {"ok": True}


async def evaluate_scheduled_daily_pulses(scan_runner, target_user_id: Optional[str] = None, force: bool = False) -> int:
    """Evaluates due opening-hour Morning Pulse scans across persisted business branches."""
    sb = get_supabase_admin()
    if sb is None:
        return 0

    def _load_rows():
        q = sb.table("business_pulse_settings").select("*")
        if target_user_id:
            q = q.eq("user_id", target_user_id)
        return q.execute().data or []

    rows = await asyncio.to_thread(_load_rows)
    triggered_count = 0

    for row in rows:
        uid = str(row.get("user_id") or "").strip()
        if not uid:
            continue
        prefs = row.get("notif_prefs") or {}
        if not force and not prefs.get("morningPulse", True):
            continue

        branches = list(row.get("branches") or [])
        if not branches:
            continue

        try:
            profile = await asyncio.to_thread(_ensure_and_reset_profile_sync, uid, "", row.get("business_name") or "")
        except Exception:
            continue

        plan = profile.get("plan", "free")
        limit = PLAN_CATALOG.get(plan, PLAN_CATALOG["free"])["scan_limit"]
        used = int(profile.get("scans_used_month", 0) or 0)
        if plan != "premium" and used >= limit:
            continue

        row_dirty = False
        for idx, branch in enumerate(branches):
            if not isinstance(branch, dict):
                continue
            loc = str(branch.get("location") or "").strip()
            if not loc:
                continue

            tz_name = str(branch.get("ianaTimezone") or "Africa/Lagos").strip()
            tz = timezone.utc
            if ZoneInfo is not None:
                try:
                    tz = ZoneInfo(tz_name)
                except Exception:
                    tz = ZoneInfo("Africa/Lagos")

            local_now = datetime.now(tz)
            local_date_str = local_now.strftime("%Y-%m-%d")
            open_hr = _parse_open_hour(str(branch.get("operatingHours") or "08:00 - 20:00"))

            if not force:
                if branch.get("lastMorningPulseDate") == local_date_str:
                    continue
                if local_now.hour < open_hr:
                    continue

            biz_name = str(row.get("business_name") or "Business").strip()
            biz_type = str(row.get("business_type") or "Retail & Consumer").strip()
            prod = str(branch.get("products") or "").strip()
            prod_part = f" focusing on {prod}" if prod else ""
            prompt_str = (
                f"Live daily business telemetry for {biz_name} ({biz_type}{prod_part}) in {loc}: "
                f"real-time hourly cashflow, footfall, congestion, street FX, clearing prices and commercial actions"
            )

            try:
                scan_data = await asyncio.wait_for(scan_runner(prompt_str, profile), timeout=90.0)
            except Exception as exc:
                logger.warning(f"Scheduled pulse scan failed for user={uid} branch={loc}: {exc}")
                continue

            if not isinstance(scan_data, dict) or scan_data.get("status") == "AMBIGUOUS_TARGET":
                continue

            fin = scan_data.get("financial_metrics") or {}
            live_det = fin.get("live_deterministic") or {}
            ml_proj = fin.get("ml_projected") or {}
            planet = (scan_data.get("temporal_context") or {}).get("planetary_physics") or {}
            ov = scan_data.get("city_overview") or {}

            curr = str(fin.get("local_currency") or (fin.get("pricing_matrix") or {}).get("currency") or "USD").upper()
            daily_cf = float(live_det.get("projected_daily_cashflow_local") or fin.get("daily_volume") or 0)
            proj_24h = float(ml_proj.get("projected_24h_total_local") or daily_cf)
            phase = str(live_det.get("realtime_market_phase") or "ACTIVE TRADING").replace("_", " ")
            resolved_city = str(ov.get("city_name") or loc)
            resolved_tz = str(planet.get("iana_timezone") or tz_name)
            branch_id = str(branch.get("id") or "branch-hq")
            sched_lbl = f"{open_hr:02d}:00 LOCAL"

            notif_row = {
                "user_id": uid,
                "branch_id": branch_id,
                "category": "MORNING PULSE",
                "schedule": sched_lbl,
                "title": f"Opening benchmark for {resolved_city}: {curr} {daily_cf:,.0f} daily flow",
                "body": f"24H ML projection stands at {curr} {proj_24h:,.0f}. Current status: {phase}.",
                "accent": True,
                "is_read": False,
                "pulse_date": local_date_str,
            }

            def _save_notif_sync():
                sb.table("pulse_notifications").upsert(
                    notif_row, on_conflict="user_id,branch_id,category,pulse_date"
                ).execute()

            await asyncio.to_thread(_save_notif_sync)
            branches[idx] = {
                **branch,
                "ianaTimezone": resolved_tz,
                "lastMorningPulseDate": local_date_str,
            }
            row_dirty = True
            triggered_count += 1

        if row_dirty:
            def _save_branch_state():
                sb.table("business_pulse_settings").update({
                    "branches": branches,
                    "updated_at": datetime.now(timezone.utc).isoformat(),
                }).eq("user_id", uid).execute()

            await asyncio.to_thread(_save_branch_state)

    return triggered_count
