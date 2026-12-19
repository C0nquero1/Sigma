import html
import logging
import os
from datetime import datetime, timezone
from typing import Optional

import httpx
import redis.asyncio as redis

logger = logging.getLogger("StreetAI.PaymentReceipt")
_LOCAL_SENT_REFS: set[str] = set()


async def _claim_receipt_once(reference: str) -> bool:
    key_ref = (reference or "").strip()
    if not key_ref:
        return True
    if key_ref in _LOCAL_SENT_REFS:
        return False

    redis_url = os.getenv("REDIS_URL", "").strip()
    if redis_url:
        r = None
        try:
            r = redis.from_url(redis_url, decode_responses=True)
            claimed = await r.set(
                f"payment_receipt_sent:{key_ref}", "1", ex=2592000, nx=True
            )
            if not claimed:
                _LOCAL_SENT_REFS.add(key_ref)
                return False
        except Exception as e:
            logger.warning(f"Redis receipt dedupe fallback to memory for {key_ref}: {e}")
        finally:
            if r is not None:
                try:
                    await r.aclose()
                except Exception:
                    pass

    _LOCAL_SENT_REFS.add(key_ref)
    return True


async def _release_receipt_claim(reference: str) -> None:
    key_ref = (reference or "").strip()
    if not key_ref:
        return
    _LOCAL_SENT_REFS.discard(key_ref)

    redis_url = os.getenv("REDIS_URL", "").strip()
    if redis_url:
        r = None
        try:
            r = redis.from_url(redis_url, decode_responses=True)
            await r.delete(f"payment_receipt_sent:{key_ref}")
        except Exception:
            pass
        finally:
            if r is not None:
                try:
                    await r.aclose()
                except Exception:
                    pass


def _format_amount(amount: float, currency: str) -> str:
    curr = (currency or "USD").strip().upper()
    if curr == "NGN":
        return f"₦{amount:,.2f}"
    if curr == "USD":
        return f"${amount:,.2f}"
    return f"{curr} {amount:,.2f}"


def _build_receipt_html(
    customer_name: str,
    receipt_number: str,
    date_str: str,
    plan_label: str,
    amount_display: str,
    channel_label: str,
    reference: str,
    coupon_code: Optional[str] = None,
) -> str:
    greeting = f"Hi {html.escape(customer_name)}," if customer_name else "Hi there,"
    e_receipt = html.escape(receipt_number)
    e_date = html.escape(date_str)
    e_plan = html.escape(plan_label)
    e_amount = html.escape(amount_display)
    e_channel = html.escape(channel_label)
    e_ref = html.escape(reference)

    coupon_row = ""
    if coupon_code:
        e_coupon = html.escape(coupon_code.strip().upper())
        coupon_row = (
            f'<tr><td style="padding:7px 0;color:#94a3b8;">Coupon</td>'
            f'<td align="right" style="padding:7px 0;color:#34d399;font-family:monospace;">{e_coupon}</td></tr>'
        )

    return f"""
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:540px;margin:0 auto;padding:32px 24px;background-color:#0b0f17;color:#f8fafc;border-radius:12px;border:1px solid #1e293b;">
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
      <h2 style="margin:0 0 14px;font-size:22px;font-weight:700;color:#ffffff;">
        Payment received
      </h2>
      <p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#cbd5e1;">
        {greeting} your payment has been confirmed and your <strong>1ntegr</strong> workspace is updated.
      </p>

      <table width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #1e293b;border-bottom:1px solid #1e293b;padding:10px 0;margin-bottom:24px;font-size:13px;">
        <tr><td style="padding:7px 0;color:#94a3b8;">Receipt</td><td align="right" style="padding:7px 0;color:#f8fafc;font-weight:600;">{e_receipt}</td></tr>
        <tr><td style="padding:7px 0;color:#94a3b8;">Date</td><td align="right" style="padding:7px 0;color:#f8fafc;">{e_date}</td></tr>
        <tr><td style="padding:7px 0;color:#94a3b8;">Plan</td><td align="right" style="padding:7px 0;color:#f8fafc;">{e_plan}</td></tr>
        {coupon_row}
        <tr><td style="padding:7px 0;color:#94a3b8;">Amount paid</td><td align="right" style="padding:7px 0;color:#34d399;font-weight:700;">{e_amount}</td></tr>
        <tr><td style="padding:7px 0;color:#94a3b8;">Method</td><td align="right" style="padding:7px 0;color:#f8fafc;">{e_channel}</td></tr>
        <tr><td style="padding:7px 0;color:#94a3b8;">Reference</td><td align="right" style="padding:7px 0;color:#cbd5e1;font-family:monospace;">{e_ref}</td></tr>
      </table>

      <a href="https://www.1ntegr.app/" style="display:inline-block;padding:12px 24px;background-color:#10b981;color:#052e16;text-decoration:none;font-weight:700;border-radius:8px;font-size:14px;">
        Open 1ntegr Workspace
      </a>

      <p style="margin:28px 0 0;padding-top:18px;border-top:1px solid #1e293b;font-size:12px;line-height:1.5;color:#64748b;">
        This is an automated receipt from an unmonitored address. Please do not reply to this email.
      </p>
    </div>
    """


async def send_payment_receipt_email(
    to_email: str,
    reference: str,
    receipt_number: str,
    plan: str,
    billing_cycle: str = "monthly",
    amount: float = 0.0,
    currency: str = "USD",
    payment_channel: str = "Card",
    customer_name: str = "",
    coupon_code: Optional[str] = None,
    gateway: str = "",
) -> bool:
    clean_email = (to_email or "").strip()
    clean_ref = (reference or "").strip()
    if not clean_email or not clean_ref:
        logger.warning(f"Receipt skipped: missing email or ref ({clean_ref})")
        return False

    resend_key = os.getenv("RESEND_API_KEY", "").strip()
    if not resend_key:
        logger.warning(f"Receipt skipped: RESEND_API_KEY not configured (ref={clean_ref})")
        return False

    if not await _claim_receipt_once(clean_ref):
        logger.info(f"Receipt already sent, skipping duplicate (ref={clean_ref})")
        return False

    from_addr = os.getenv("RECEIPT_FROM_EMAIL", "1ntegr <noreply@1ntegr.app>").strip()
    clean_name = (customer_name or "").strip()
    clean_receipt = (receipt_number or "").strip() or f"1NT-{clean_ref[-8:].upper()}"
    plan_clean = "premium" if str(plan).strip().lower() == "premium" else "pro"
    cycle_clean = "Yearly" if str(billing_cycle).strip().lower() == "yearly" else "Monthly"
    plan_label = f"1ntegr {plan_clean.title()} ({cycle_clean})"
    amount_display = _format_amount(float(amount or 0.0), currency)
    channel_label = (payment_channel or "Card").replace("_", " ").strip().title()
    date_str = datetime.now(timezone.utc).strftime("%b %d, %Y · %H:%M UTC")

    text_body = (
        f"1NTEGR INTELLIGENCE\n\n"
        f"Payment received\n\n"
        f"Receipt: {clean_receipt}\n"
        f"Date: {date_str}\n"
        f"Plan: {plan_label}\n"
        + (f"Coupon: {coupon_code.strip().upper()}\n" if coupon_code else "")
        + f"Amount paid: {amount_display}\n"
        f"Method: {channel_label}\n"
        f"Reference: {clean_ref}\n\n"
        f"Open workspace: https://www.1ntegr.app/\n\n"
        f"This is an automated receipt from an unmonitored address. Please do not reply to this email."
    )

    html_body = _build_receipt_html(
        customer_name=clean_name,
        receipt_number=clean_receipt,
        date_str=date_str,
        plan_label=plan_label,
        amount_display=amount_display,
        channel_label=channel_label,
        reference=clean_ref,
        coupon_code=coupon_code,
    )

    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(
                "https://api.resend.com/emails",
                headers={
                    "Authorization": f"Bearer {resend_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "from": from_addr,
                    "to": [clean_email],
                    "subject": f"Your 1ntegr payment receipt — {clean_receipt}",
                    "html": html_body,
                    "text": text_body,
                },
            )
        if resp.status_code >= 400:
            await _release_receipt_claim(clean_ref)
            logger.error(f"Resend receipt failed ({resp.status_code}) ref={clean_ref}: {resp.text}")
            return False

        logger.info(f"Sent 1ntegr receipt ({gateway}) to {clean_email} ref={clean_ref}")
        return True
    except Exception as exc:
        await _release_receipt_claim(clean_ref)
        logger.exception(f"Receipt send error ref={clean_ref}: {exc}")
        return False
