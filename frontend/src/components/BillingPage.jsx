import React, { useState, useEffect } from 'react';
import { getAccessToken } from '../lib/supabaseClient';

const sans = "'Inter', 'SF Pro Display', -apple-system, BlinkMacSystemFont, sans-serif";
const mono = "'JetBrains Mono', 'Geist Mono', ui-monospace, SFMono-Regular, monospace";
const API_BASE = (import.meta?.env?.VITE_API_BASE_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');

export const BILLING_STORAGE_KEY = 'sigma_billing_state_v1';
export const API_ACCESS_STORAGE_KEY = 'sigma_api_access_v1';

const getCurrentMonthKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const detectDefaultCheckoutCurrency = () => {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    if (tz.toLowerCase() === 'africa/lagos') return 'NGN';
    const lang = (navigator?.language || '').toUpperCase();
    if (lang.endsWith('-NG')) return 'NGN';
  } catch {
    // default to USD globally
  }
  return 'USD';
};

export const getBillingState = () => {
  const currentMonth = getCurrentMonthKey();
  const fallback = {
    plan: 'free', // 'free' | 'pro' | 'premium'
    billingCycle: 'monthly',
    monthKey: currentMonth,
    scansUsed: 0,
    scanLimit: 2,
    coupon: null, // { code, discountPct, remainingSlots }
    transactions: [],
  };
  try {
    const raw = localStorage.getItem(BILLING_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    const plan = ['free', 'pro', 'premium'].includes(parsed.plan) ? parsed.plan : 'free';
    const scanLimit = plan === 'free' ? 2 : plan === 'pro' ? 60 : 999999;
    const isNewMonth = parsed.monthKey !== currentMonth;
    return {
      ...fallback,
      ...parsed,
      plan,
      monthKey: currentMonth,
      scansUsed: isNewMonth ? 0 : Math.max(0, Number(parsed.scansUsed || 0)),
      scanLimit,
      coupon: parsed.coupon && parsed.coupon.code ? parsed.coupon : null,
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
    };
  } catch {
    return fallback;
  }
};

export const saveBillingState = (next) => {
  try {
    localStorage.setItem(BILLING_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage limits
  }
  return next;
};

export const recordScanUsage = () => {
  const cur = getBillingState();
  const updated = {
    ...cur,
    scansUsed: cur.scansUsed + 1,
  };
  return saveBillingState(updated);
};

export const hasRemainingScans = () => {
  const cur = getBillingState();
  if (cur.plan === 'premium') return true;
  return cur.scansUsed < cur.scanLimit;
};

export const syncBillingFromBackend = async () => {
  const token = await getAccessToken();
  if (!token) return getBillingState();

  try {
    const res = await fetch(`${API_BASE}/api/v1/billing/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return getBillingState();
    const data = await res.json();
    const cur = getBillingState();
    const next = saveBillingState({
      ...cur,
      plan: data.plan || cur.plan,
      scansUsed: Number(data.scans_used ?? cur.scansUsed),
      scanLimit: Number(data.scan_limit ?? cur.scanLimit),
      monthKey: data.month_key || cur.monthKey,
    });
    if (data.api_access) {
      try {
        localStorage.setItem(API_ACCESS_STORAGE_KEY, JSON.stringify(data.api_access));
      } catch {}
    }
    return next;
  } catch {
    return getBillingState();
  }
};

const recordVerifiedTransaction = (data, fallbackRef) => {
  const cur = getBillingState();
  const tx = {
    id: data.reference || fallbackRef,
    date: new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }),
    desc: `${String(data.plan || 'pro').toUpperCase()} Plan (${data.billing_cycle === 'yearly' ? 'Annual' : 'Monthly'})${data.coupon_code ? ` · Coupon ${data.coupon_code}` : ''}`,
    amount: data.usd_amount != null ? `$${Number(data.usd_amount).toFixed(2)}` : 'Paid',
    allowance: data.plan === 'premium' ? 'Unlimited corridor scans' : '60 corridor scans / month',
    status: 'Paid',
  };
  const exists = cur.transactions.some((t) => t.id === tx.id);
  return saveBillingState({
    ...cur,
    plan: data.plan || cur.plan,
    billingCycle: data.billing_cycle || cur.billingCycle,
    scanLimit: Number(data.scan_limit ?? cur.scanLimit),
    scansUsed: Number(data.scans_used ?? cur.scansUsed),
    transactions: exists ? cur.transactions : [tx, ...cur.transactions],
  });
};

export const verifyPaystackReturn = async (reference) => {
  const token = await getAccessToken();
  if (!token || !reference) return null;

  try {
    const res = await fetch(
      `${API_BASE}/api/v1/billing/paystack/verify?reference=${encodeURIComponent(reference)}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!res.ok) return null;
    const data = await res.json();
    return recordVerifiedTransaction(data, reference);
  } catch {
    return null;
  }
};

export const verifyFlutterwaveReturn = async (transactionId, txRef = '') => {
  const token = await getAccessToken();
  if (!token || !transactionId) return null;

  try {
    const qs = new URLSearchParams({ transaction_id: String(transactionId) });
    if (txRef) qs.set('tx_ref', String(txRef));
    const res = await fetch(`${API_BASE}/api/v1/billing/flutterwave/verify?${qs.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    const data = await res.json();
    return recordVerifiedTransaction(data, txRef || `flw_${transactionId}`);
  } catch {
    return null;
  }
};

const verifyCouponWithBackend = async (rawCode) => {
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code) return { valid: false, error: 'Enter a coupon code first.' };

  try {
    const res = await fetch(`${API_BASE}/api/v1/billing/validate-coupon`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.valid) {
      return {
        valid: true,
        coupon: {
          code: data.code || code,
          discountPct: Number(data.discount_pct ?? 30),
          remainingSlots: data.remaining_slots ?? null,
        },
      };
    }
    return { valid: false, error: data?.detail || data?.message || 'Invalid or expired coupon code.' };
  } catch {
    return { valid: false, error: 'Unable to reach coupon verification server.' };
  }
};

const startUnifiedCheckout = async ({ planId, billingCycle, couponCode, currency }) => {
  const token = await getAccessToken();
  if (!token) {
    throw new Error('Sign in to your account before starting checkout.');
  }

  const res = await fetch(`${API_BASE}/api/v1/billing/checkout/initialize`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      plan: planId,
      billing_cycle: billingCycle,
      coupon_code: couponCode || null,
      currency: currency === 'NGN' ? 'NGN' : 'USD',
      callback_url: window.location.origin,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.authorization_url) {
    throw new Error(data?.detail || data?.message || `Checkout initialization failed (HTTP ${res.status}).`);
  }
  window.location.href = data.authorization_url;
};

const computeDiscountedPrice = (basePrice, planId, coupon) => {
  if (!basePrice || planId === 'free' || !coupon || !coupon.discountPct) return basePrice;
  const pct = Math.max(0, Math.min(90, Number(coupon.discountPct)));
  return Number((basePrice * (1 - pct / 100)).toFixed(2));
};

const formatPlanPrice = (val) => {
  const num = Number(val);
  if (!Number.isFinite(num)) return '0';
  return Number.isInteger(num) ? String(num) : num.toFixed(2);
};

const CornerReticles = ({ color = 'rgba(16, 185, 129, 0.48)', size = 7 }) => (
  <>
    <span style={{ position: 'absolute', top: -1, left: -1, width: size, height: size, borderTop: `1.5px solid ${color}`, borderLeft: `1.5px solid ${color}`, pointerEvents: 'none' }} />
    <span style={{ position: 'absolute', top: -1, right: -1, width: size, height: size, borderTop: `1.5px solid ${color}`, borderRight: `1.5px solid ${color}`, pointerEvents: 'none' }} />
    <span style={{ position: 'absolute', bottom: -1, left: -1, width: size, height: size, borderBottom: `1.5px solid ${color}`, borderLeft: `1.5px solid ${color}`, pointerEvents: 'none' }} />
    <span style={{ position: 'absolute', bottom: -1, right: -1, width: size, height: size, borderBottom: `1.5px solid ${color}`, borderRight: `1.5px solid ${color}`, pointerEvents: 'none' }} />
  </>
);

const PLANS = [
  {
    id: 'free',
    code: 'TIER 01',
    name: 'Free',
    monthlyPrice: 0,
    yearlyMonthlyPrice: 0,
    quotaLabel: '2 corridor scans / month',
    tagline: 'Verify ground-truth telemetry on your street before upgrading.',
    features: [
      '2 full corridor scans every month (resets monthly)',
      'Live Valgo micro-cell heatmap & flowmap vectors',
      '6-card adaptive executive brief & Reality Delta',
      'API access excluded (separate enterprise license)',
    ],
  },
  {
    id: 'pro',
    code: 'TIER 02 // RECOMMENDED',
    name: 'Pro',
    monthlyPrice: 39,
    yearlyMonthlyPrice: 29,
    quotaLabel: '60 corridor scans / month',
    tagline: 'For operators, store owners, and analysts making weekly field decisions.',
    highlighted: true,
    features: [
      '60 corridor scans per month',
      'Business Intel live daily dashboard (1 location)',
      'Deep Analysis topology & covariance terminal',
      'CSV & JSON telemetry exports',
      'API access excluded (separate enterprise license)',
    ],
  },
  {
    id: 'premium',
    code: 'TIER 03',
    name: 'Premium',
    monthlyPrice: 139,
    yearlyMonthlyPrice: 109,
    quotaLabel: 'Unlimited corridor scans',
    tagline: 'For multi-branch businesses, regional distributors, and investment teams.',
    features: [
      'Unlimited real-time corridor scans',
      'Multi-Branch Business Intel (up to 10 locations)',
      'Morning Pulse, Peak Time & Street FX live alerts',
      'SHA-256 Living Citations & Excel/PDF brief exports',
      'API access excluded (separate enterprise license)',
    ],
  },
];

/* ============================================================================
   COUPON BAR (30% OFF PRO & PREMIUM FOR EARLY USERS)
   ============================================================================ */
const CouponBar = ({ appliedCoupon, onApply, onRemove }) => {
  const [codeInput, setCodeInput] = useState('');
  const [checking, setChecking] = useState(false);
  const [feedback, setFeedback] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!codeInput.trim() || checking) return;
    setChecking(true);
    setFeedback('');
    const result = await verifyCouponWithBackend(codeInput);
    setChecking(false);
    if (!result.valid) {
      setFeedback(result.error || 'Invalid coupon code.');
      return;
    }
    onApply(result.coupon);
    setCodeInput('');
    setFeedback('');
  };

  return (
    <div
      className="bil-coupon-bar"
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '10px',
        background: appliedCoupon ? 'rgba(2, 44, 22, 0.35)' : '#070908',
        border: appliedCoupon ? '1px solid rgba(16, 185, 129, 0.45)' : '1px solid rgba(255,255,255,0.09)',
        borderRadius: '8px',
        padding: '10px 13px',
        marginBottom: '14px',
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
        <span style={{ fontFamily: mono, fontSize: '8.5px', fontWeight: '700', color: '#10b981', letterSpacing: '0.09em' }}>
          {appliedCoupon
            ? `COUPON ACTIVE // ${appliedCoupon.code} (${appliedCoupon.discountPct}% OFF PRO & PREMIUM)`
            : 'EARLY-ACCESS DISCOUNT // COUPON CODE'}
        </span>
        <span style={{ fontSize: '11px', color: '#a1a1aa' }}>
          {appliedCoupon
            ? `${appliedCoupon.discountPct}% discount is applied automatically to Pro and Premium plans${appliedCoupon.remainingSlots != null ? ` (${appliedCoupon.remainingSlots} early slots left).` : '.'}`
            : 'Have an early-adopter coupon? Apply it to unlock 30% off Pro and Premium.'}
        </span>
      </div>

      {appliedCoupon ? (
        <button
          type="button"
          onClick={onRemove}
          style={{
            background: 'transparent',
            border: '1px solid rgba(255,255,255,0.2)',
            borderRadius: '6px',
            color: '#e4e4e7',
            padding: '5px 10px',
            fontFamily: mono,
            fontSize: '9px',
            fontWeight: '700',
            cursor: 'pointer',
          }}
        >
          REMOVE COUPON
        </button>
      ) : (
        <form onSubmit={handleSubmit} className="bil-coupon-form" style={{ display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap' }}>
          <input
            type="text"
            value={codeInput}
            onChange={(e) => {
              setCodeInput(e.target.value);
              if (feedback) setFeedback('');
            }}
            placeholder="Enter coupon code"
            style={{
              background: '#000000',
              border: '1px solid rgba(255,255,255,0.16)',
              borderRadius: '6px',
              padding: '6px 10px',
              color: '#ffffff',
              fontFamily: mono,
              fontSize: '10.5px',
              textTransform: 'uppercase',
              outline: 'none',
              width: '155px',
              boxSizing: 'border-box',
            }}
          />
          <button
            type="submit"
            disabled={checking || !codeInput.trim()}
            style={{
              background: codeInput.trim() ? '#10b981' : '#141414',
              color: codeInput.trim() ? '#000000' : '#52525b',
              border: 'none',
              borderRadius: '6px',
              padding: '7px 11px',
              fontFamily: mono,
              fontSize: '9.5px',
              fontWeight: '700',
              cursor: codeInput.trim() ? 'pointer' : 'not-allowed',
            }}
          >
            {checking ? 'CHECKING...' : 'APPLY 30% OFF'}
          </button>
          {feedback && (
            <span style={{ fontFamily: mono, fontSize: '9.5px', color: '#e4e4e7', width: '100%' }}>
              // {feedback}
            </span>
          )}
        </form>
      )}
    </div>
  );
};

/* ============================================================================
   POST-AUTH & OUT-OF-SCANS PAYWALL MODAL
   ============================================================================ */
export function PlanPaywallModal({ isOpen, reason = 'onboarding', onClose, onPlanUpdated }) {
  const [cycle, setCycle] = useState('monthly');
  const [checkoutCurrency, setCheckoutCurrency] = useState(() => detectDefaultCheckoutCurrency());
  const [billing, setBilling] = useState(() => getBillingState());
  const [billingLoaded, setBillingLoaded] = useState(false);
  const [processingPlan, setProcessingPlan] = useState(null);
  const [checkoutError, setCheckoutError] = useState('');

  useEffect(() => {
    let active = true;
    if (!isOpen) {
      setBillingLoaded(false);
      return undefined;
    }
    setCheckoutError('');
    setBillingLoaded(false);
    syncBillingFromBackend().then((synced) => {
      if (!active) return;
      const hasQuota =
        synced.plan === 'premium' ||
        Number(synced.scansUsed || 0) < Number(synced.scanLimit || 0);
      if (reason === 'exhausted' && hasQuota) {
        if (onClose) onClose();
        return;
      }
      setBilling(synced);
      setBillingLoaded(true);
    });
    return () => {
      active = false;
    };
  }, [isOpen, reason]);

  if (!isOpen || !billingLoaded) return null;

  const isExhausted = reason === 'exhausted';
  const isOnboarding = reason === 'onboarding';
  const activeCoupon = billing.coupon;
  const currentPlanLabel =
    billing.plan === 'premium' ? 'Premium' : billing.plan === 'pro' ? 'Pro' : 'Free';
  const currentLimitLabel = billing.plan === 'premium' ? 'Unlimited' : billing.scanLimit;

  const handleApplyCoupon = (couponObj) => {
    const next = saveBillingState({ ...billing, coupon: couponObj });
    setBilling(next);
  };

  const handleRemoveCoupon = () => {
    const next = saveBillingState({ ...billing, coupon: null });
    setBilling(next);
  };

  const handleSelectPlan = async (planObj) => {
    setCheckoutError('');
    if (planObj.id === 'free') {
      if (isExhausted && billing.plan === 'free') return;
      const next = saveBillingState({
        ...billing,
        plan: 'free',
        scanLimit: 2,
      });
      setBilling(next);
      if (onPlanUpdated) onPlanUpdated(next);
      onClose();
      return;
    }

    setProcessingPlan(planObj.id);
    try {
      await startUnifiedCheckout({
        planId: planObj.id,
        billingCycle: cycle,
        couponCode: activeCoupon?.code || null,
        currency: checkoutCurrency,
      });
    } catch (err) {
      setCheckoutError(err?.message || 'Could not start checkout.');
      setProcessingPlan(null);
    }
  };

  return (
    <div
      className="sigma-mono-scroll bil-modal-backdrop"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10050,
        background: 'rgba(0, 0, 0, 0.86)',
        backdropFilter: 'blur(14px)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'flex-start',
        padding: '22px 16px',
        overflowY: 'auto',
        boxSizing: 'border-box',
      }}
    >
      <div
        className="bil-modal-shell"
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: '860px',
          margin: 'auto',
          background: '#050706',
          border: '1px solid rgba(255, 255, 255, 0.14)',
          borderRadius: '12px',
          padding: '22px 24px',
          boxShadow: '0 32px 84px rgba(0, 0, 0, 0.95)',
          fontFamily: sans,
          color: '#ffffff',
          boxSizing: 'border-box',
        }}
      >
        <CornerReticles color="rgba(16, 185, 129, 0.6)" size={8} />

        <button
          type="button"
          onClick={onClose}
          aria-label="Close billing modal"
          title="Close"
          style={{
            position: 'absolute',
            top: '14px',
            right: '14px',
            zIndex: 2,
            background: 'rgba(255,255,255,0.04)',
            border: '1px solid rgba(255,255,255,0.16)',
            borderRadius: '8px',
            color: '#d4d4d8',
            width: '32px',
            height: '32px',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 0,
            cursor: 'pointer',
          }}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', flexWrap: 'wrap', marginBottom: '14px', paddingRight: '42px' }}>
          <div>
            <div style={{ fontFamily: mono, fontSize: '9px', color: '#10b981', fontWeight: '700', letterSpacing: '0.12em', marginBottom: '4px' }}>
              {isExhausted
                ? `MONTHLY QUOTA REACHED // ${currentPlanLabel.toUpperCase()} PLAN · ${billing.scansUsed}/${currentLimitLabel} SCANS USED`
                : isOnboarding
                  ? `WELCOME TO 1NTEGR // FREE PLAN · ${billing.scansUsed}/${currentLimitLabel} SCANS USED`
                  : `CURRENT PLAN: ${currentPlanLabel.toUpperCase()} // ${billing.scansUsed}/${currentLimitLabel} SCANS USED`}
            </div>
            <h2 className="bil-modal-title" style={{ fontSize: '20px', fontWeight: '700', letterSpacing: '-0.03em', margin: '0 0 4px 0' }}>
              {isExhausted
                ? `You have used your ${billing.scanLimit} ${currentPlanLabel} scans for this month`
                : isOnboarding
                  ? 'Start on Free or unlock Pro & Premium'
                  : `You are currently on the ${currentPlanLabel} plan`}
            </h2>
            <p style={{ fontSize: '12px', color: '#a1a1aa', margin: 0, lineHeight: 1.45 }}>
              {isExhausted
                ? billing.plan === 'pro'
                  ? 'Upgrade to Premium to unlock unlimited real-time corridor scans immediately, or wait for your monthly reset.'
                  : 'Upgrade to Pro or Premium to continue running real-time corridor scans immediately, or wait for your monthly reset.'
                : isOnboarding
                  ? 'Your account includes 2 free corridor scans every month. Upgrade anytime for higher capacity or daily Business Intel.'
                  : 'Upgrade anytime to unlock higher monthly capacity or daily Business Intel. API access is licensed separately.'}
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <div style={{ display: 'inline-flex', background: '#000000', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '6px', padding: '2px', gap: '2px' }}>
              {['USD', 'NGN'].map((curr) => (
                <button
                  key={curr}
                  type="button"
                  onClick={() => setCheckoutCurrency(curr)}
                  style={{
                    border: 'none',
                    borderRadius: '4px',
                    padding: '4px 8px',
                    fontFamily: mono,
                    fontSize: '9px',
                    fontWeight: '700',
                    cursor: 'pointer',
                    background: checkoutCurrency === curr ? '#10b981' : 'transparent',
                    color: checkoutCurrency === curr ? '#000000' : '#71717a',
                  }}
                >
                  {curr}
                </button>
              ))}
            </div>

            <div style={{ display: 'inline-flex', background: '#000000', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '6px', padding: '2px', gap: '2px' }}>
              {['monthly', 'yearly'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCycle(c)}
                  style={{
                    border: 'none',
                    borderRadius: '4px',
                    padding: '4px 9px',
                    fontFamily: mono,
                    fontSize: '9px',
                    fontWeight: '700',
                    textTransform: 'uppercase',
                    cursor: 'pointer',
                    background: cycle === c ? '#ffffff' : 'transparent',
                    color: cycle === c ? '#000000' : '#71717a',
                  }}
                >
                  {c === 'yearly' ? 'Yearly (-20%)' : 'Monthly'}
                </button>
              ))}
            </div>

          </div>
        </div>

        <CouponBar appliedCoupon={activeCoupon} onApply={handleApplyCoupon} onRemove={handleRemoveCoupon} />

        {checkoutError && (
          <div style={{ marginBottom: '12px', background: 'rgba(127, 29, 29, 0.25)', border: '1px solid rgba(248, 113, 113, 0.4)', borderRadius: '7px', padding: '8px 12px', fontFamily: mono, fontSize: '10px', color: '#fca5a5' }}>
            // {checkoutError}
          </div>
        )}

        <div className="bil-modal-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
          {PLANS.map((plan) => {
            const basePrice = cycle === 'yearly' ? plan.yearlyMonthlyPrice : plan.monthlyPrice;
            const finalPrice = computeDiscountedPrice(basePrice, plan.id, activeCoupon);
            const hasDiscount = plan.id !== 'free' && activeCoupon && finalPrice < basePrice;
            const isCurrent = billing.plan === plan.id;
            const freeLocked = plan.id === 'free' && isExhausted && billing.plan === 'free';

            return (
              <div
                key={plan.id}
                style={{
                  background: plan.highlighted ? '#090e0c' : '#080808',
                  border: plan.highlighted ? '1px solid rgba(16, 185, 129, 0.5)' : '1px solid rgba(255, 255, 255, 0.09)',
                  borderRadius: '9px',
                  padding: '16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontFamily: mono, fontSize: '8.5px', fontWeight: '700', color: plan.highlighted ? '#10b981' : '#71717a', letterSpacing: '0.09em' }}>
                    {plan.code}
                  </span>
                  {isCurrent ? (
                    <span style={{ fontFamily: mono, fontSize: '8.5px', background: 'rgba(16,185,129,0.15)', color: '#10b981', border: '1px solid rgba(16,185,129,0.35)', padding: '2px 5px', borderRadius: '4px', fontWeight: '700' }}>
                      CURRENT
                    </span>
                  ) : hasDiscount ? (
                    <span style={{ fontFamily: mono, fontSize: '8.5px', background: 'rgba(16,185,129,0.15)', color: '#10b981', border: '1px solid rgba(16,185,129,0.35)', padding: '2px 5px', borderRadius: '4px', fontWeight: '700' }}>
                      -{activeCoupon.discountPct}% OFF
                    </span>
                  ) : null}
                </div>

                <div>
                  <div style={{ fontSize: '15px', fontWeight: '700', color: '#ffffff' }}>{plan.name}</div>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', marginTop: '4px', flexWrap: 'wrap' }}>
                    {hasDiscount && (
                      <span style={{ fontFamily: mono, fontSize: '14px', color: '#71717a', textDecoration: 'line-through' }}>
                        ${formatPlanPrice(basePrice)}
                      </span>
                    )}
                    <span style={{ fontFamily: mono, fontSize: '24px', fontWeight: '700', color: '#ffffff', letterSpacing: '-0.03em' }}>
                      ${formatPlanPrice(finalPrice)}
                    </span>
                    <span style={{ fontFamily: mono, fontSize: '10px', color: '#71717a' }}>
                      / mo{cycle === 'yearly' && basePrice > 0 ? ' (yearly)' : ''}
                    </span>
                  </div>
                  <div style={{ fontFamily: mono, fontSize: '9.5px', color: '#10b981', fontWeight: '600', marginTop: '4px' }}>
                    {plan.quotaLabel}
                  </div>
                </div>

                <p style={{ fontSize: '11.5px', color: '#a1a1aa', margin: 0, lineHeight: 1.45 }}>{plan.tagline}</p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', borderTop: '1px solid rgba(255,255,255,0.07)', paddingTop: '10px', flex: 1 }}>
                  {plan.features.map((f) => (
                    <div key={f} style={{ display: 'flex', alignItems: 'flex-start', gap: '7px', fontSize: '11px', color: f.includes('excluded') ? '#71717a' : '#d4d4d8', lineHeight: 1.4 }}>
                      <span style={{ color: f.includes('excluded') ? '#52525b' : '#10b981', fontFamily: mono, fontWeight: '700' }}>
                        {f.includes('excluded') ? '×' : '✓'}
                      </span>
                      <span>{f}</span>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={freeLocked || processingPlan === plan.id}
                  onClick={() => handleSelectPlan(plan)}
                  style={{
                    marginTop: '4px',
                    width: '100%',
                    padding: '9px 12px',
                    borderRadius: '7px',
                    border: plan.highlighted ? 'none' : '1px solid rgba(255,255,255,0.18)',
                    background: freeLocked ? '#141414' : plan.highlighted ? '#10b981' : '#ffffff',
                    color: freeLocked ? '#52525b' : '#000000',
                    fontFamily: sans,
                    fontSize: '12px',
                    fontWeight: '700',
                    cursor: freeLocked ? 'not-allowed' : 'pointer',
                  }}
                >
                  {processingPlan === plan.id
                    ? 'Opening Checkout...'
                    : freeLocked
                    ? 'Monthly Free Limit Reached'
                    : plan.id === 'free'
                    ? 'Continue with Free (2 Scans/Mo)'
                    : 'Pay'}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <style>{`
        .sigma-mono-scroll { color-scheme: dark; scrollbar-width: thin; scrollbar-color: rgba(255,255,255,0.16) #000000; }
        .sigma-mono-scroll::-webkit-scrollbar { width: 5px; height: 5px; }
        .sigma-mono-scroll::-webkit-scrollbar-track { background: #000000; }
        .sigma-mono-scroll::-webkit-scrollbar-button { display: none; width: 0; height: 0; }
        .sigma-mono-scroll::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.16); border-radius: 999px; }
        .sigma-mono-scroll::-webkit-scrollbar-thumb:hover { background: rgba(255,255,255,0.38); }
        @media (max-width: 768px) {
          .bil-modal-backdrop { padding: 12px !important; }
          .bil-modal-shell { padding: 15px 14px !important; }
          .bil-modal-title { font-size: 17px !important; }
          .bil-coupon-form { width: 100%; }
          .bil-coupon-form input { flex: 1; width: auto !important; min-width: 130px; }
        }
      `}</style>
    </div>
  );
}

/* ============================================================================
   MAIN BILLING & SUBSCRIPTION MANAGEMENT VIEW
   ============================================================================ */
export default function BillingPage({ onNavigateToApi, embedded = false }) {
  const [billing, setBilling] = useState(() => getBillingState());
  const [billingCycle, setBillingCycle] = useState(billing.billingCycle || 'monthly');
  const [checkoutCurrency, setCheckoutCurrency] = useState(() => detectDefaultCheckoutCurrency());
  const [activatingPlan, setActivatingPlan] = useState(null);
  const [statusBanner, setStatusBanner] = useState('');
  const [errorBanner, setErrorBanner] = useState('');

  const [apiAccess, setApiAccess] = useState(() => {
    try {
      const raw = localStorage.getItem(API_ACCESS_STORAGE_KEY);
      return raw ? JSON.parse(raw) : { status: 'locked' };
    } catch {
      return { status: 'locked' };
    }
  });

  useEffect(() => {
    syncBillingFromBackend().then((synced) => {
      setBilling(synced);
      try {
        const raw = localStorage.getItem(API_ACCESS_STORAGE_KEY);
        if (raw) setApiAccess(JSON.parse(raw));
      } catch {}
    });
  }, []);

  const activeCoupon = billing.coupon;

  const handleApplyCoupon = (couponObj) => {
    const next = saveBillingState({ ...billing, coupon: couponObj });
    setBilling(next);
    setErrorBanner('');
    setStatusBanner(`Coupon ${couponObj.code} applied — ${couponObj.discountPct}% off Pro and Premium plans.`);
    setTimeout(() => setStatusBanner(''), 3500);
  };

  const handleRemoveCoupon = () => {
    const next = saveBillingState({ ...billing, coupon: null });
    setBilling(next);
  };

  const handlePlanChange = async (planObj) => {
    if (planObj.id === billing.plan && billingCycle === billing.billingCycle) return;
    setErrorBanner('');

    if (planObj.id === 'free') {
      setStatusBanner('Contact support@1ntegr.app to cancel or downgrade an active subscription.');
      return;
    }

    setActivatingPlan(planObj.id);
    try {
      await startUnifiedCheckout({
        planId: planObj.id,
        billingCycle,
        couponCode: activeCoupon?.code || null,
        currency: checkoutCurrency,
      });
    } catch (err) {
      setErrorBanner(err?.message || 'Unable to launch checkout.');
      setActivatingPlan(null);
    }
  };

  const remainingScans =
    billing.plan === 'premium'
      ? 'Unlimited'
      : `${Math.max(0, billing.scanLimit - billing.scansUsed)} of ${billing.scanLimit}`;

  const usagePct =
    billing.plan === 'premium'
      ? 100
      : Math.min(100, Math.round((billing.scansUsed / Math.max(1, billing.scanLimit)) * 100));

  return (
    <div
      className={`sigma-mono-scroll bil-page-root${embedded ? ' bil-embedded' : ''}`}
      style={{
        flex: 1,
        height: '100%',
        background: '#000000',
        color: '#ffffff',
        padding: embedded ? '18px 20px 24px 20px' : '22px 3vw 48px 3vw',
        overflowY: 'auto',
        fontFamily: sans,
        position: 'relative',
        boxSizing: 'border-box',
      }}
    >
      {!embedded && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundImage: 'radial-gradient(rgba(255, 255, 255, 0.055) 1px, transparent 1px)',
            backgroundSize: '28px 28px',
            pointerEvents: 'none',
            zIndex: 0,
          }}
        />
      )}

      <div className="bil-page-inner" style={{ position: 'relative', zIndex: 1, maxWidth: '1040px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '18px' }}>
        {/* HEADER */}
        <div
          className="bil-page-header"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            flexWrap: 'wrap',
            gap: '12px',
            paddingBottom: '14px',
            borderBottom: '1px solid rgba(255,255,255,0.08)',
          }}
        >
          <div>
            <div style={{ fontSize: '9px', color: '#10b981', fontFamily: mono, textTransform: 'uppercase', letterSpacing: '0.12em', marginBottom: '5px', fontWeight: '700' }}>
              WORKSPACE BILLING // MONTHLY SUBSCRIPTIONS
            </div>
            <h1 className="bil-page-title" style={{ fontSize: embedded ? '18px' : 'clamp(19px, 2vw, 23px)', fontWeight: '700', color: '#ffffff', margin: '0 0 4px 0', letterSpacing: '-0.03em', lineHeight: 1.12 }}>
              Plans &amp; Scan Allowance
            </h1>
            <p style={{ fontSize: '12px', color: '#a1a1aa', margin: 0, lineHeight: 1.45 }}>
              Monthly workspace subscriptions reset automatically on the 1st of every month. Enterprise API access is licensed separately.
            </p>
          </div>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              padding: '5px 10px',
              borderRadius: '6px',
              background: '#060a08',
              border: '1px solid rgba(16, 185, 129, 0.35)',
              fontFamily: mono,
              fontSize: '9.5px',
              color: '#10b981',
              fontWeight: '700',
              letterSpacing: '0.06em',
            }}
          >
            <span style={{ width: '5px', height: '5px', borderRadius: '50%', background: '#10b981' }} />
            ACTIVE PLAN // {billing.plan.toUpperCase()}
          </div>
        </div>

        {statusBanner && (
          <div style={{ background: 'rgba(2, 44, 22, 0.45)', border: '1px solid rgba(16, 185, 129, 0.45)', borderRadius: '7px', padding: '9px 12px', fontFamily: mono, fontSize: '10.5px', color: '#a7f3d0' }}>
            &gt; {statusBanner}
          </div>
        )}
        {errorBanner && (
          <div style={{ background: 'rgba(127, 29, 29, 0.25)', border: '1px solid rgba(248, 113, 113, 0.4)', borderRadius: '7px', padding: '9px 12px', fontFamily: mono, fontSize: '10.5px', color: '#fca5a5' }}>
            // {errorBanner}
          </div>
        )}

        {/* TOP METRICS: LIVE MONTHLY SCAN QUOTA + SEPARATE API LICENSE STATUS */}
        <div className="bil-split" style={{ gap: '14px' }}>
          <div className="bil-card" style={{ position: 'relative', background: '#060606', border: '1px solid rgba(255,255,255,0.09)', borderRadius: '10px', padding: '16px 18px' }}>
            <CornerReticles />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', gap: '8px' }}>
              <span style={{ fontFamily: mono, fontSize: '9px', color: '#71717a', fontWeight: '700', letterSpacing: '0.09em' }}>
                MONTHLY CORRIDOR SCANS ({billing.monthKey})
              </span>
              <span style={{ fontFamily: mono, fontSize: '8.5px', color: '#10b981', fontWeight: '700' }}>
                RESETS 1ST OF MONTH
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginBottom: '10px' }}>
              <span style={{ fontFamily: mono, fontSize: '24px', fontWeight: '700', color: '#ffffff', letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums' }}>
                {remainingScans}
              </span>
              <span style={{ fontFamily: mono, fontSize: '10.5px', color: '#a1a1aa' }}>scans remaining</span>
            </div>

            <div style={{ width: '100%', height: '4px', background: 'rgba(255,255,255,0.07)', borderRadius: '2px', overflow: 'hidden', marginBottom: '8px' }}>
              <div
                style={{
                  width: `${usagePct}%`,
                  height: '100%',
                  background: billing.plan !== 'premium' && billing.scansUsed >= billing.scanLimit ? '#ffffff' : '#10b981',
                  transition: 'width 0.3s ease',
                }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: mono, fontSize: '9.5px', color: '#71717a' }}>
              <span>Used this month: {billing.scansUsed}</span>
              <span>Plan ceiling: {billing.plan === 'premium' ? 'Unlimited' : `${billing.scanLimit} / mo`}</span>
            </div>
          </div>

          <div className="bil-card" style={{ position: 'relative', background: '#060807', border: '1px solid rgba(16, 185, 129, 0.28)', borderRadius: '10px', padding: '16px 18px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '12px' }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', gap: '8px' }}>
                <span style={{ fontFamily: mono, fontSize: '9px', color: '#10b981', fontWeight: '700', letterSpacing: '0.09em' }}>
                  STANDALONE ADD-ON // ENTERPRISE API
                </span>
                <span style={{ fontFamily: mono, fontSize: '8.5px', padding: '2px 6px', borderRadius: '4px', background: 'rgba(255,255,255,0.07)', color: '#e4e4e7', fontWeight: '700' }}>
                  {apiAccess.status === 'approved' ? 'APPROVED' : apiAccess.status === 'pending' ? 'PENDING APPROVAL' : 'SEPARATE LICENSE'}
                </span>
              </div>
              <div style={{ fontSize: '14px', fontWeight: '700', color: '#ffffff', letterSpacing: '-0.02em', marginBottom: '4px' }}>
                Dedicated API &amp; Webhook Pipeline — From $499/mo
              </div>
              <p style={{ fontSize: '11.5px', color: '#a1a1aa', margin: 0, lineHeight: 1.48 }}>
                Not included in Free, Pro, or Premium. High-throughput programmatic access requires founder review, invoice settlement, and manual key activation.
              </p>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <span style={{ fontFamily: mono, fontSize: '9.5px', color: '#71717a' }}>
                {apiAccess.requestId ? `Ref: ${apiAccess.requestId}` : 'Manual founder approval gate'}
              </span>
              {onNavigateToApi && (
                <button
                  type="button"
                  onClick={onNavigateToApi}
                  style={{
                    background: '#ffffff',
                    color: '#000000',
                    border: 'none',
                    borderRadius: '6px',
                    padding: '7px 12px',
                    fontFamily: mono,
                    fontSize: '9.5px',
                    fontWeight: '700',
                    cursor: 'pointer',
                  }}
                >
                  {apiAccess.status === 'approved' ? 'OPEN API CONSOLE' : 'REQUEST API ACCESS →'}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* 3 CORE SUBSCRIPTION PLANS (FREE / PRO / PREMIUM) + COUPON BAR */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '12px', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <h2 style={{ fontSize: '15px', fontWeight: '700', color: '#ffffff', margin: '0 0 2px 0', letterSpacing: '-0.02em' }}>
                Workspace Subscription Tiers
              </h2>
              <p style={{ fontSize: '11.5px', color: '#71717a', margin: 0 }}>
                Select a monthly or annual plan. Checkout currency: <strong style={{ color: '#e4e4e7' }}>{checkoutCurrency}</strong>.
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <div style={{ display: 'inline-flex', background: '#080808', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '7px', padding: '2px', gap: '2px' }}>
                {['USD', 'NGN'].map((curr) => (
                  <button
                    key={curr}
                    type="button"
                    onClick={() => setCheckoutCurrency(curr)}
                    style={{
                      border: 'none',
                      borderRadius: '5px',
                      padding: '5px 9px',
                      fontFamily: mono,
                      fontSize: '9.5px',
                      fontWeight: '700',
                      cursor: 'pointer',
                      background: checkoutCurrency === curr ? '#10b981' : 'transparent',
                      color: checkoutCurrency === curr ? '#000000' : '#71717a',
                    }}
                  >
                    {curr}
                  </button>
                ))}
              </div>

              <div style={{ display: 'inline-flex', background: '#080808', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '7px', padding: '2px', gap: '2px' }}>
                {['monthly', 'yearly'].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setBillingCycle(c)}
                    style={{
                      border: 'none',
                      borderRadius: '5px',
                      padding: '5px 10px',
                      fontFamily: mono,
                      fontSize: '9.5px',
                      fontWeight: '700',
                      textTransform: 'uppercase',
                      cursor: 'pointer',
                      background: billingCycle === c ? '#ffffff' : 'transparent',
                      color: billingCycle === c ? '#000000' : '#71717a',
                    }}
                  >
                    {c === 'yearly' ? 'Yearly · Save 20%' : 'Monthly'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <CouponBar appliedCoupon={activeCoupon} onApply={handleApplyCoupon} onRemove={handleRemoveCoupon} />

          <div className="bil-grid-3" style={{ gap: '12px' }}>
            {PLANS.map((plan) => {
              const basePrice = billingCycle === 'yearly' ? plan.yearlyMonthlyPrice : plan.monthlyPrice;
              const finalPrice = computeDiscountedPrice(basePrice, plan.id, activeCoupon);
              const hasDiscount = plan.id !== 'free' && activeCoupon && finalPrice < basePrice;
              const isCurrent = billing.plan === plan.id;

              return (
                <div
                  key={plan.id}
                  className="bil-plan-card"
                  style={{
                    position: 'relative',
                    background: plan.highlighted ? '#070b09' : '#060606',
                    border: isCurrent
                      ? '1.5px solid #10b981'
                      : plan.highlighted
                      ? '1px solid rgba(16, 185, 129, 0.42)'
                      : '1px solid rgba(255,255,255,0.09)',
                    borderRadius: '10px',
                    padding: '18px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '11px',
                  }}
                >
                  {plan.highlighted && <CornerReticles color="rgba(16, 185, 129, 0.65)" size={7} />}

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontFamily: mono, fontSize: '9px', fontWeight: '700', color: plan.highlighted ? '#10b981' : '#71717a', letterSpacing: '0.09em' }}>
                      {plan.code}
                    </span>
                    {isCurrent ? (
                      <span style={{ fontFamily: mono, fontSize: '8.5px', background: '#10b981', color: '#000000', padding: '2px 6px', borderRadius: '4px', fontWeight: '700' }}>
                        ACTIVE
                      </span>
                    ) : hasDiscount ? (
                      <span style={{ fontFamily: mono, fontSize: '8.5px', background: 'rgba(16,185,129,0.15)', color: '#10b981', border: '1px solid rgba(16,185,129,0.35)', padding: '2px 6px', borderRadius: '4px', fontWeight: '700' }}>
                        -{activeCoupon.discountPct}% OFF
                      </span>
                    ) : null}
                  </div>

                  <div>
                    <div style={{ fontSize: '16px', fontWeight: '700', color: '#ffffff', letterSpacing: '-0.02em' }}>{plan.name}</div>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', marginTop: '5px', flexWrap: 'wrap' }}>
                      {hasDiscount && (
                        <span style={{ fontFamily: mono, fontSize: '15px', color: '#71717a', textDecoration: 'line-through' }}>
                          ${formatPlanPrice(basePrice)}
                        </span>
                      )}
                      <span style={{ fontFamily: mono, fontSize: '26px', fontWeight: '700', color: '#ffffff', letterSpacing: '-0.03em' }}>
                        ${formatPlanPrice(finalPrice)}
                      </span>
                      <span style={{ fontFamily: mono, fontSize: '10px', color: '#71717a' }}>
                        / mo{billingCycle === 'yearly' && basePrice > 0 ? ' (billed annually)' : ''}
                      </span>
                    </div>
                    <div style={{ fontFamily: mono, fontSize: '10px', color: '#10b981', fontWeight: '600', marginTop: '4px' }}>
                      {plan.quotaLabel}
                    </div>
                  </div>

                  <p style={{ fontSize: '11.5px', color: '#a1a1aa', margin: 0, lineHeight: 1.48 }}>{plan.tagline}</p>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '7px', borderTop: '1px solid rgba(255,255,255,0.07)', paddingTop: '11px', flex: 1 }}>
                    {plan.features.map((f) => (
                      <div key={f} style={{ display: 'flex', alignItems: 'flex-start', gap: '7px', fontSize: '11.5px', color: f.includes('excluded') ? '#71717a' : '#e4e4e7', lineHeight: 1.4 }}>
                        <span style={{ color: f.includes('excluded') ? '#52525b' : '#10b981', fontFamily: mono, fontWeight: '700' }}>
                          {f.includes('excluded') ? '×' : '✓'}
                        </span>
                        <span>{f}</span>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    disabled={isCurrent || activatingPlan === plan.id}
                    onClick={() => handlePlanChange(plan)}
                    style={{
                      marginTop: '6px',
                      width: '100%',
                      padding: '9px 14px',
                      borderRadius: '7px',
                      border: isCurrent ? '1px solid rgba(16, 185, 129, 0.4)' : plan.highlighted ? 'none' : '1px solid rgba(255,255,255,0.18)',
                      background: isCurrent ? 'rgba(2, 44, 22, 0.45)' : plan.highlighted ? '#10b981' : '#ffffff',
                      color: isCurrent ? '#10b981' : '#000000',
                      fontFamily: sans,
                      fontSize: '12px',
                      fontWeight: '700',
                      cursor: isCurrent ? 'default' : 'pointer',
                    }}
                  >
                    {activatingPlan === plan.id
                      ? 'Opening Checkout...'
                      : isCurrent
                      ? 'Current Plan'
                      : plan.id === 'free'
                      ? 'Switch to Free'
                      : 'Pay'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* REAL SESSION SUBSCRIPTION LEDGER */}
        <div className="bil-card" style={{ background: '#060606', borderRadius: '10px', padding: '16px 18px', border: '1px solid rgba(255,255,255,0.09)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <h3 style={{ fontSize: '13px', fontWeight: '650', color: '#ffffff', margin: 0 }}>Subscription Ledger</h3>
            <span style={{ fontFamily: mono, fontSize: '9px', color: '#71717a' }}>{billing.transactions.length} RECORDS</span>
          </div>

          {billing.transactions.length === 0 ? (
            <div style={{ padding: '16px', border: '1px dashed rgba(255,255,255,0.09)', borderRadius: '7px', textAlign: 'center', fontFamily: mono, fontSize: '10px', color: '#71717a' }}>
              // No paid subscription invoices recorded yet. Currently on the Free tier (2 scans/month).
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
              {billing.transactions.map((inv) => (
                <div key={inv.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', padding: '10px 12px', background: '#0a0a0a', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '7px' }}>
                  <div>
                    <div style={{ fontSize: '12px', fontWeight: '600', color: '#ffffff' }}>{inv.desc}</div>
                    <div style={{ fontFamily: mono, fontSize: '9.5px', color: '#71717a', marginTop: '2px' }}>{inv.id} · {inv.date}</div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontFamily: mono }}>
                    <span style={{ fontSize: '10px', color: '#10b981' }}>{inv.allowance}</span>
                    <span style={{ fontSize: '12.5px', fontWeight: '700', color: '#ffffff' }}>{inv.amount}</span>
                    <span style={{ fontSize: '8.5px', padding: '2px 6px', borderRadius: '4px', background: 'rgba(16,185,129,0.15)', color: '#10b981', fontWeight: '700' }}>{inv.status}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&display=swap');
        .bil-split { display: grid; grid-template-columns: 1fr 1.15fr; }
        .bil-grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); }
        @media (max-width: 1020px) {
          .bil-split { grid-template-columns: 1fr; }
          .bil-grid-3 { grid-template-columns: 1fr; }
        }
        @media (max-width: 768px) {
          .bil-page-root { padding: 14px 14px 36px 14px !important; }
          .bil-page-root.bil-embedded { padding: 14px !important; }
          .bil-page-inner { gap: 14px !important; }
          .bil-page-header { padding-bottom: 12px !important; }
          .bil-page-title { font-size: 18px !important; }
          .bil-card, .bil-plan-card { padding: 14px !important; }
          .bil-coupon-form { width: 100%; }
          .bil-coupon-form input { flex: 1; width: auto !important; min-width: 130px; }
        }
        .sigma-mono-scroll { color-scheme: dark; scrollbar-width: thin; scrollbar-color: rgba(255,255,255,0.16) #000000; }
        .sigma-mono-scroll::-webkit-scrollbar { width: 5px; height: 5px; }
        .sigma-mono-scroll::-webkit-scrollbar-track { background: #000000; }
        .sigma-mono-scroll::-webkit-scrollbar-button { display: none; width: 0; height: 0; }
        .sigma-mono-scroll::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.16); border-radius: 999px; }
        .sigma-mono-scroll::-webkit-scrollbar-thumb:hover { background: rgba(255,255,255,0.38); }
      `}</style>
    </div>
  );
}