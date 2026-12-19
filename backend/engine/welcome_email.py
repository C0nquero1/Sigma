import os
import logging
import httpx
import redis.asyncio as redis
from fastapi import APIRouter, Header, HTTPException, Request

logger = logging.getLogger("StreetAI.WelcomeEmail")
router = APIRouter(prefix="/api/v1/webhooks", tags=["webhooks"])

_LOCAL_SENT_IDS: set[str] = set()


async def _claim_delivery_once(user_id: str) -> bool:
    if not user_id:
        return True
    if user_id in _LOCAL_SENT_IDS:
        return False
    redis_url = os.getenv("REDIS_URL", "").strip()
    if redis_url:
        try:
            r = redis.from_url(redis_url, decode_responses=True)
            claimed = await r.set(f"welcome_email_sent:{user_id}", "1", ex=2592000, nx=True)
            await r.aclose()
            if not claimed:
                _LOCAL_SENT_IDS.add(user_id)
                return False
        except Exception as e:
            logger.warning(f"Redis dedupe fallback to memory for {user_id}: {e}")
    _LOCAL_SENT_IDS.add(user_id)
    return True


def _build_welcome_html(display_name: str) -> str:
    greeting = f"Hi {display_name}," if display_name else "Welcome aboard,"
    return f"""
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 540px; margin: 0 auto; padding: 32px 24px; background-color: #0b0f17; color: #f8fafc; border-radius: 12px; border: 1px solid #1e293b;">
      <div style="margin-bottom:20px;padding-bottom:16px;border-bottom:1px solid #1e293b;">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0">
          <tr>
            <td style="vertical-align:middle;padding-right:10px;">
              <img src="https://www.1ntegr.app/1ntegr-mark-badge.png" width="30" height="30" alt="1ntegr" style="display:block;width:30px;height:30px;border:0;outline:none;text-decoration:none;border-radius:7px;" />
            </td>
            <td style="vertical-align:middle;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:12px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#10b981;">
              1NTEGR <span style="color:#ffffff;">INTELLIGENCE</span>
            </td>
          </tr>
        </table>
      </div>
      <h2 style="margin: 0 0 14px; font-size: 22px; font-weight: 700; color: #ffffff;">
        Your 1ntegr workspace is ready
      </h2>
      <p style="margin: 0 0 16px; font-size: 15px; line-height: 1.6; color: #cbd5e1;">
        {greeting} your email address is confirmed and your <strong>1ntegr</strong> account is now active.
      </p>
      <p style="margin: 0 0 24px; font-size: 15px; line-height: 1.6; color: #cbd5e1;">
        You can now run live spatial &amp; economic intelligence scans, inspect real-time foot traffic and cash velocity, and manage your API access directly from your workspace.
      </p>
      <a href="https://1ntegr.app" style="display: inline-block; padding: 12px 24px; background-color: #10b981; color: #052e16; text-decoration: none; font-weight: 700; border-radius: 8px;">
        Open 1ntegr Workspace
      </a>
      <p style="margin: 28px 0 0; padding-top: 18px; border-top: 1px solid #1e293b; font-size: 13px; color: #94a3b8;">
        Need help? Reach the 1ntegr support team at <a href="mailto:support@1ntegr.app" style="color: #34d399;">support@1ntegr.app</a>.
      </p>
    </div>
    """


@router.post("/supabase-welcome")
async def supabase_welcome_webhook(
    request: Request,
    x_webhook_secret: str | None = Header(default=None),
):
    expected_secret = os.getenv("SUPABASE_WEBHOOK_SECRET", "").strip()
    if not expected_secret or x_webhook_secret != expected_secret:
        raise HTTPException(status_code=401, detail="Invalid webhook secret")

    resend_key = os.getenv("RESEND_API_KEY", "").strip()
    if not resend_key:
        raise HTTPException(status_code=500, detail="RESEND_API_KEY not configured")

    payload = await request.json()
    event_type = str(payload.get("type") or "").upper()
    record = payload.get("record") or {}
    old_record = payload.get("old_record") or {}

    user_id = str(record.get("id") or "").strip()
    email = str(record.get("email") or "").strip()
    confirmed_now = record.get("email_confirmed_at")
    confirmed_before = old_record.get("email_confirmed_at")

    just_confirmed = (
        (event_type == "UPDATE" and bool(confirmed_now) and not bool(confirmed_before))
        or (event_type == "INSERT" and bool(confirmed_now))
    )
    if not email or not just_confirmed:
        return {"status": "ignored", "reason": "not_initial_confirmation"}

    if not await _claim_delivery_once(user_id):
        return {"status": "ignored", "reason": "already_sent"}

    meta = record.get("raw_user_meta_data") or {}
    display_name = str(meta.get("full_name") or meta.get("name") or "").strip()

    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.post(
            "https://api.resend.com/emails",
            headers={
                "Authorization": f"Bearer {resend_key}",
                "Content-Type": "application/json",
            },
            json={
                "from": "1ntegr <noreply@1ntegr.app>",
                "to": [email],
                "reply_to": "support@1ntegr.app",
                "subject": "Welcome to 1ntegr",
                "html": _build_welcome_html(display_name),
            },
        )

    if resp.status_code >= 400:
        _LOCAL_SENT_IDS.discard(user_id)
        logger.error(f"Resend welcome email failed ({resp.status_code}): {resp.text}")
        raise HTTPException(status_code=502, detail="Upstream email provider error")

    logger.info(f"Sent Welcome to 1ntegr email to {email}")
    return {"status": "sent", "email": email}
