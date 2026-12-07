import React, { useState, useEffect } from 'react';

const sans = "'Inter', 'SF Pro Display', -apple-system, BlinkMacSystemFont, sans-serif";
const mono = "'JetBrains Mono', 'Geist Mono', ui-monospace, SFMono-Regular, monospace";

export const BILLING_STORAGE_KEY = 'sigma_billing_state_v1';
export const API_ACCESS_STORAGE_KEY = 'sigma_api_access_v1';

const getCurrentMonthKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

export const getBillingState = () => {
  const currentMonth = getCurrentMonthKey();
  const fallback = {
    plan: 'free', // 'free' | 'pro' | 'premium'
    billingCycle: 'monthly',
    monthKey: currentMonth,
    scansUsed: 0,
    scanLimit: 2,
    transactions: [],
  };
  try {
    const raw = localStorage.getItem(BILLING_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    const plan = ['free', 'pro', 'premium'].includes(parsed.plan) ? parsed.plan : 'free';
    const scanLimit = plan === 'free' ? 2 : plan === 'pro' ? 60 : 999999;
    // Automatic monthly reset on the 1st of every month
    const isNewMonth = parsed.monthKey !== currentMonth;
    return {
      ...fallback,
      ...parsed,
      plan,
      monthKey: currentMonth,
      scansUsed: isNewMonth ? 0 : Math.max(0, Number(parsed.scansUsed || 0)),
      scanLimit,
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

const CornerReticles = ({ color = 'rgba(16, 185, 129, 0.48)', size = 8 }) => (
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
   POST-AUTH & OUT-OF-SCANS PAYWALL MODAL
   ============================================================================ */
export function PlanPaywallModal({ isOpen, reason = 'onboarding', onClose, onPlanUpdated }) {
  const [cycle, setCycle] = useState('monthly');
  const [billing, setBilling] = useState(() => getBillingState());
  const [processingPlan, setProcessingPlan] = useState(null);

  useEffect(() => {
    if (isOpen) {
      setBilling(getBillingState());
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const isExhausted = reason === 'exhausted';

  const handleSelectPlan = (planObj) => {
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
    setTimeout(() => {
      const unitPrice = cycle === 'yearly' ? planObj.yearlyMonthlyPrice * 12 : planObj.monthlyPrice;
      const tx = {
        id: `INV-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`,
        date: new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }),
        desc: `${planObj.name} Plan (${cycle === 'yearly' ? 'Annual' : 'Monthly'})`,
        amount: `$${unitPrice.toFixed(2)}`,
        allowance: planObj.quotaLabel,
        status: 'Active',
      };
      const next = saveBillingState({
        ...billing,
        plan: planObj.id,
        billingCycle: cycle,
        scanLimit: planObj.id === 'pro' ? 60 : 999999,
        transactions: [tx, ...billing.transactions],
      });
      setBilling(next);
      setProcessingPlan(null);
      if (onPlanUpdated) onPlanUpdated(next);
      onClose();
    }, 700);
  };

  return (
    <div
      className="sigma-mono-scroll"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10050,
        background: 'rgba(0, 0, 0, 0.86)',
        backdropFilter: 'blur(14px)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'flex-start',
        padding: '32px 24px',
        overflowY: 'auto',
        boxSizing: 'border-box',
      }}
    >
      <div
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: '1040px',
          margin: 'auto',
          background: '#050706',
          border: '1px solid rgba(255, 255, 255, 0.14)',
          borderRadius: '14px',
          padding: '32px',
          boxShadow: '0 40px 100px rgba(0, 0, 0, 0.95)',
          fontFamily: sans,
          color: '#ffffff',
          boxSizing: 'border-box',
        }}
      >
        <CornerReticles color="rgba(16, 185, 129, 0.6)" size={10} />

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px', flexWrap: 'wrap', marginBottom: '26px' }}>
          <div>
            <div style={{ fontFamily: mono, fontSize: '10px', color: '#10b981', fontWeight: '700', letterSpacing: '0.12em', marginBottom: '6px' }}>
              {isExhausted
                ? `MONTHLY QUOTA REACHED // ${billing.scansUsed}/${billing.scanLimit} SCANS USED`
                : 'WORKSPACE ACCESS // SELECT YOUR PLAN'}
            </div>
            <h2 style={{ fontSize: '26px', fontWeight: '700', letterSpacing: '-0.035em', margin: '0 0 6px 0' }}>
              {isExhausted
                ? 'You have used your 2 free scans for this month'
                : 'Choose how you read physical reality'}
            </h2>
            <p style={{ fontSize: '13.5px', color: '#a1a1aa', margin: 0 }}>
              {isExhausted
                ? 'Upgrade to Pro or Premium to continue running real-time corridor scans immediately, or wait for your monthly reset.'
                : 'Start with 2 free scans every month, or unlock daily Business Intel and unlimited scans. API access is licensed separately.'}
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ display: 'inline-flex', background: '#000000', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '7px', padding: '3px', gap: '3px' }}>
              {['monthly', 'yearly'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCycle(c)}
                  style={{
                    border: 'none',
                    borderRadius: '5px',
                    padding: '5px 11px',
                    fontFamily: mono,
                    fontSize: '10px',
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

            <button
              type="button"
              onClick={onClose}
              style={{
                background: 'transparent',
                border: '1px solid rgba(255,255,255,0.14)',
                borderRadius: '6px',
                color: '#a1a1aa',
                padding: '6px 10px',
                fontFamily: mono,
                fontSize: '10px',
                cursor: 'pointer',
              }}
            >
              CLOSE
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))', gap: '16px' }}>
          {PLANS.map((plan) => {
            const price = cycle === 'yearly' ? plan.yearlyMonthlyPrice : plan.monthlyPrice;
            const isCurrent = billing.plan === plan.id;
            const freeLocked = plan.id === 'free' && isExhausted && billing.plan === 'free';

            return (
              <div
                key={plan.id}
                style={{
                  background: plan.highlighted ? '#090e0c' : '#080808',
                  border: plan.highlighted ? '1px solid rgba(16, 185, 129, 0.5)' : '1px solid rgba(255, 255, 255, 0.09)',
                  borderRadius: '10px',
                  padding: '22px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '14px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontFamily: mono, fontSize: '9.5px', fontWeight: '700', color: plan.highlighted ? '#10b981' : '#71717a', letterSpacing: '0.09em' }}>
                    {plan.code}
                  </span>
                  {isCurrent && (
                    <span style={{ fontFamily: mono, fontSize: '9px', background: 'rgba(16,185,129,0.15)', color: '#10b981', border: '1px solid rgba(16,185,129,0.35)', padding: '2px 6px', borderRadius: '4px', fontWeight: '700' }}>
                      CURRENT
                    </span>
                  )}
                </div>

                <div>
                  <div style={{ fontSize: '18px', fontWeight: '700', color: '#ffffff' }}>{plan.name}</div>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', marginTop: '6px' }}>
                    <span style={{ fontFamily: mono, fontSize: '32px', fontWeight: '700', color: '#ffffff', letterSpacing: '-0.04em' }}>
                      ${price}
                    </span>
                    <span style={{ fontFamily: mono, fontSize: '11px', color: '#71717a' }}>
                      / mo{cycle === 'yearly' && price > 0 ? ' (billed yearly)' : ''}
                    </span>
                  </div>
                  <div style={{ fontFamily: mono, fontSize: '10.5px', color: '#10b981', fontWeight: '600', marginTop: '6px' }}>
                    {plan.quotaLabel}
                  </div>
                </div>

                <p style={{ fontSize: '12.5px', color: '#a1a1aa', margin: 0, lineHeight: 1.5 }}>{plan.tagline}</p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', borderTop: '1px solid rgba(255,255,255,0.07)', paddingTop: '12px', flex: 1 }}>
                  {plan.features.map((f) => (
                    <div key={f} style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', fontSize: '12px', color: f.includes('excluded') ? '#71717a' : '#d4d4d8', lineHeight: 1.45 }}>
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
                    marginTop: '6px',
                    width: '100%',
                    padding: '11px 14px',
                    borderRadius: '7px',
                    border: plan.highlighted ? 'none' : '1px solid rgba(255,255,255,0.18)',
                    background: freeLocked ? '#141414' : plan.highlighted ? '#10b981' : '#ffffff',
                    color: freeLocked ? '#52525b' : '#000000',
                    fontFamily: sans,
                    fontSize: '12.5px',
                    fontWeight: '700',
                    cursor: freeLocked ? 'not-allowed' : 'pointer',
                  }}
                >
                  {processingPlan === plan.id
                    ? 'Activating Plan...'
                    : freeLocked
                    ? 'Monthly Free Limit Reached'
                    : plan.id === 'free'
                    ? 'Continue with Free (2 Scans/Mo)'
                    : `Activate ${plan.name}`}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <style>{`
        .sigma-mono-scroll { color-scheme: dark; }
        .sigma-mono-scroll::-webkit-scrollbar { width: 5px; height: 5px; }
        .sigma-mono-scroll::-webkit-scrollbar-track { background: #000000; }
        .sigma-mono-scroll::-webkit-scrollbar-button { display: none; width: 0; height: 0; }
        .sigma-mono-scroll::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.16); border-radius: 999px; }
        .sigma-mono-scroll::-webkit-scrollbar-thumb:hover { background: rgba(255,255,255,0.38); }
      `}</style>
    </div>
  );
}

/* ============================================================================
   MAIN BILLING & SUBSCRIPTION MANAGEMENT VIEW
   ============================================================================ */
export default function BillingPage({ onNavigateToApi }) {
  const [billing, setBilling] = useState(() => getBillingState());
  const [billingCycle, setBillingCycle] = useState(billing.billingCycle || 'monthly');
  const [activatingPlan, setActivatingPlan] = useState(null);
  const [statusBanner, setStatusBanner] = useState('');

  const [apiAccess, setApiAccess] = useState(() => {
    try {
      const raw = localStorage.getItem(API_ACCESS_STORAGE_KEY);
      return raw ? JSON.parse(raw) : { status: 'locked' };
    } catch {
      return { status: 'locked' };
    }
  });

  const handlePlanChange = (planObj) => {
    if (planObj.id === billing.plan && billingCycle === billing.billingCycle) return;
    setActivatingPlan(planObj.id);
    setTimeout(() => {
      const amount =
        planObj.id === 'free'
          ? 0
          : billingCycle === 'yearly'
          ? planObj.yearlyMonthlyPrice * 12
          : planObj.monthlyPrice;

      const newTx =
        amount > 0
          ? [
              {
                id: `INV-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`,
                date: new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }),
                desc: `${planObj.name} Plan (${billingCycle === 'yearly' ? 'Annual' : 'Monthly'})`,
                amount: `$${amount.toFixed(2)}`,
                allowance: planObj.quotaLabel,
                status: 'Paid',
              },
              ...billing.transactions,
            ]
          : billing.transactions;

      const next = saveBillingState({
        ...billing,
        plan: planObj.id,
        billingCycle,
        scanLimit: planObj.id === 'free' ? 2 : planObj.id === 'pro' ? 60 : 999999,
        transactions: newTx,
      });
      setBilling(next);
      setActivatingPlan(null);
      setStatusBanner(`Subscription updated to ${planObj.name} (${planObj.quotaLabel}).`);
      setTimeout(() => setStatusBanner(''), 3500);
    }, 650);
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
      className="sigma-mono-scroll"
      style={{
        flex: 1,
        background: '#000000',
        color: '#ffffff',
        padding: '44px 4.5vw 88px 4.5vw',
        overflowY: 'auto',
        fontFamily: sans,
        position: 'relative',
        minHeight: '100vh',
        boxSizing: 'border-box',
      }}
    >
      {/* Subtle Monochrome + Mild Sigma Green Dot-Matrix Grid */}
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

      <div style={{ position: 'relative', zIndex: 1, maxWidth: '1360px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '32px' }}>
        {/* HEADER — Starts Directly With Billing & Subscriptions */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            flexWrap: 'wrap',
            gap: '20px',
            paddingBottom: '26px',
            borderBottom: '1px solid rgba(255,255,255,0.08)',
          }}
        >
          <div>
            <div style={{ fontSize: '10.5px', color: '#10b981', fontFamily: mono, textTransform: 'uppercase', letterSpacing: '0.12em', marginBottom: '10px', fontWeight: '700' }}>
              WORKSPACE BILLING // MONTHLY SUBSCRIPTIONS
            </div>
            <h1 style={{ fontSize: 'clamp(28px, 3vw, 36px)', fontWeight: '700', color: '#ffffff', margin: '0 0 8px 0', letterSpacing: '-0.035em', lineHeight: 1.08 }}>
              Plans &amp; Scan Allowance
            </h1>
            <p style={{ fontSize: '14.5px', color: '#a1a1aa', margin: 0, lineHeight: 1.55 }}>
              Monthly workspace subscriptions reset automatically on the 1st of every month. Enterprise API access is licensed separately.
            </p>
          </div>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '7px 12px',
              borderRadius: '6px',
              background: '#060a08',
              border: '1px solid rgba(16, 185, 129, 0.35)',
              fontFamily: mono,
              fontSize: '10.5px',
              color: '#10b981',
              fontWeight: '700',
              letterSpacing: '0.06em',
            }}
          >
            <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10b981' }} />
            ACTIVE PLAN // {billing.plan.toUpperCase()}
          </div>
        </div>

        {statusBanner && (
          <div style={{ background: 'rgba(2, 44, 22, 0.45)', border: '1px solid rgba(16, 185, 129, 0.45)', borderRadius: '8px', padding: '12px 16px', fontFamily: mono, fontSize: '11.5px', color: '#a7f3d0' }}>
            &gt; {statusBanner}
          </div>
        )}

        {/* TOP METRICS: LIVE MONTHLY SCAN QUOTA + SEPARATE API LICENSE STATUS */}
        <div className="bil-split" style={{ gap: '20px' }}>
          {/* Monthly Scan Quota Card */}
          <div style={{ position: 'relative', background: '#060606', border: '1px solid rgba(255,255,255,0.09)', borderRadius: '12px', padding: '26px' }}>
            <CornerReticles />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <span style={{ fontFamily: mono, fontSize: '10px', color: '#71717a', fontWeight: '700', letterSpacing: '0.09em' }}>
                MONTHLY CORRIDOR SCANS ({billing.monthKey})
              </span>
              <span style={{ fontFamily: mono, fontSize: '10px', color: '#10b981', fontWeight: '700' }}>
                RESETS 1ST OF MONTH
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px', marginBottom: '16px' }}>
              <span style={{ fontFamily: mono, fontSize: '36px', fontWeight: '700', color: '#ffffff', letterSpacing: '-0.04em', fontVariantNumeric: 'tabular-nums' }}>
                {remainingScans}
              </span>
              <span style={{ fontFamily: mono, fontSize: '11.5px', color: '#a1a1aa' }}>scans remaining</span>
            </div>

            <div style={{ width: '100%', height: '5px', background: 'rgba(255,255,255,0.07)', borderRadius: '3px', overflow: 'hidden', marginBottom: '12px' }}>
              <div
                style={{
                  width: `${usagePct}%`,
                  height: '100%',
                  background: billing.plan !== 'premium' && billing.scansUsed >= billing.scanLimit ? '#ffffff' : '#10b981',
                  transition: 'width 0.3s ease',
                }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: mono, fontSize: '10.5px', color: '#71717a' }}>
              <span>Used this month: {billing.scansUsed}</span>
              <span>Plan ceiling: {billing.plan === 'premium' ? 'Unlimited' : `${billing.scanLimit} / mo`}</span>
            </div>
          </div>

          {/* Separate Enterprise API Access Card */}
          <div style={{ position: 'relative', background: '#060807', border: '1px solid rgba(16, 185, 129, 0.28)', borderRadius: '12px', padding: '26px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '16px' }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <span style={{ fontFamily: mono, fontSize: '10px', color: '#10b981', fontWeight: '700', letterSpacing: '0.09em' }}>
                  STANDALONE ADD-ON // ENTERPRISE API
                </span>
                <span style={{ fontFamily: mono, fontSize: '9.5px', padding: '2px 7px', borderRadius: '4px', background: 'rgba(255,255,255,0.07)', color: '#e4e4e7', fontWeight: '700' }}>
                  {apiAccess.status === 'approved' ? 'APPROVED' : apiAccess.status === 'pending' ? 'PENDING APPROVAL' : 'SEPARATE LICENSE'}
                </span>
              </div>
              <div style={{ fontSize: '18px', fontWeight: '700', color: '#ffffff', letterSpacing: '-0.02em', marginBottom: '6px' }}>
                Dedicated API &amp; Webhook Pipeline — From $499/mo
              </div>
              <p style={{ fontSize: '13px', color: '#a1a1aa', margin: 0, lineHeight: 1.55 }}>
                Not included in Free, Pro, or Premium. High-throughput programmatic access requires founder review, invoice settlement, and manual key activation.
              </p>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <span style={{ fontFamily: mono, fontSize: '10.5px', color: '#71717a' }}>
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
                    borderRadius: '7px',
                    padding: '9px 15px',
                    fontFamily: mono,
                    fontSize: '10.5px',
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

        {/* 3 CORE SUBSCRIPTION PLANS (FREE / PRO / PREMIUM) */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '20px', flexWrap: 'wrap', gap: '16px' }}>
            <div>
              <h2 style={{ fontSize: '20px', fontWeight: '700', color: '#ffffff', margin: '0 0 4px 0', letterSpacing: '-0.025em' }}>
                Workspace Subscription Tiers
              </h2>
              <p style={{ fontSize: '13px', color: '#71717a', margin: 0 }}>
                Select a monthly or annual plan. Switch or upgrade anytime.
              </p>
            </div>

            <div style={{ display: 'inline-flex', background: '#080808', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', padding: '3px', gap: '3px' }}>
              {['monthly', 'yearly'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setBillingCycle(c)}
                  style={{
                    border: 'none',
                    borderRadius: '6px',
                    padding: '6px 13px',
                    fontFamily: mono,
                    fontSize: '10.5px',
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

          <div className="bil-grid-3" style={{ gap: '18px' }}>
            {PLANS.map((plan) => {
              const price = billingCycle === 'yearly' ? plan.yearlyMonthlyPrice : plan.monthlyPrice;
              const isCurrent = billing.plan === plan.id;

              return (
                <div
                  key={plan.id}
                  style={{
                    position: 'relative',
                    background: plan.highlighted ? '#070b09' : '#060606',
                    border: isCurrent
                      ? '1.5px solid #10b981'
                      : plan.highlighted
                      ? '1px solid rgba(16, 185, 129, 0.42)'
                      : '1px solid rgba(255,255,255,0.09)',
                    borderRadius: '12px',
                    padding: '28px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '16px',
                  }}
                >
                  {plan.highlighted && <CornerReticles color="rgba(16, 185, 129, 0.65)" size={8} />}

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontFamily: mono, fontSize: '10px', fontWeight: '700', color: plan.highlighted ? '#10b981' : '#71717a', letterSpacing: '0.09em' }}>
                      {plan.code}
                    </span>
                    {isCurrent && (
                      <span style={{ fontFamily: mono, fontSize: '9px', background: '#10b981', color: '#000000', padding: '2px 7px', borderRadius: '4px', fontWeight: '700' }}>
                        ACTIVE
                      </span>
                    )}
                  </div>

                  <div>
                    <div style={{ fontSize: '20px', fontWeight: '700', color: '#ffffff', letterSpacing: '-0.02em' }}>{plan.name}</div>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', marginTop: '8px' }}>
                      <span style={{ fontFamily: mono, fontSize: '38px', fontWeight: '700', color: '#ffffff', letterSpacing: '-0.04em' }}>
                        ${price}
                      </span>
                      <span style={{ fontFamily: mono, fontSize: '11px', color: '#71717a' }}>
                        / mo{billingCycle === 'yearly' && price > 0 ? ' (billed annually)' : ''}
                      </span>
                    </div>
                    <div style={{ fontFamily: mono, fontSize: '11px', color: '#10b981', fontWeight: '600', marginTop: '6px' }}>
                      {plan.quotaLabel}
                    </div>
                  </div>

                  <p style={{ fontSize: '13px', color: '#a1a1aa', margin: 0, lineHeight: 1.55 }}>{plan.tagline}</p>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', borderTop: '1px solid rgba(255,255,255,0.07)', paddingTop: '16px', flex: 1 }}>
                    {plan.features.map((f) => (
                      <div key={f} style={{ display: 'flex', alignItems: 'flex-start', gap: '9px', fontSize: '13px', color: f.includes('excluded') ? '#71717a' : '#e4e4e7', lineHeight: 1.45 }}>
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
                      marginTop: '8px',
                      width: '100%',
                      padding: '13px 16px',
                      borderRadius: '8px',
                      border: isCurrent ? '1px solid rgba(16, 185, 129, 0.4)' : plan.highlighted ? 'none' : '1px solid rgba(255,255,255,0.18)',
                      background: isCurrent ? 'rgba(2, 44, 22, 0.45)' : plan.highlighted ? '#10b981' : '#ffffff',
                      color: isCurrent ? '#10b981' : '#000000',
                      fontFamily: sans,
                      fontSize: '13px',
                      fontWeight: '700',
                      cursor: isCurrent ? 'default' : 'pointer',
                    }}
                  >
                    {activatingPlan === plan.id
                      ? 'Updating Subscription...'
                      : isCurrent
                      ? 'Current Plan'
                      : plan.id === 'free'
                      ? 'Switch to Free'
                      : `Upgrade to ${plan.name}`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* REAL SESSION SUBSCRIPTION LEDGER (NO MOCK INVOICES) */}
        <div style={{ background: '#060606', borderRadius: '12px', padding: '26px', border: '1px solid rgba(255,255,255,0.09)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
            <h3 style={{ fontSize: '15px', fontWeight: '650', color: '#ffffff', margin: 0 }}>Subscription Ledger</h3>
            <span style={{ fontFamily: mono, fontSize: '10px', color: '#71717a' }}>{billing.transactions.length} RECORDS</span>
          </div>

          {billing.transactions.length === 0 ? (
            <div style={{ padding: '24px', border: '1px dashed rgba(255,255,255,0.09)', borderRadius: '8px', textAlign: 'center', fontFamily: mono, fontSize: '11px', color: '#71717a' }}>
              // No paid subscription invoices recorded yet. Currently on the Free tier (2 scans/month).
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {billing.transactions.map((inv) => (
                <div key={inv.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', padding: '14px 16px', background: '#0a0a0a', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '8px' }}>
                  <div>
                    <div style={{ fontSize: '13.5px', fontWeight: '600', color: '#ffffff' }}>{inv.desc}</div>
                    <div style={{ fontFamily: mono, fontSize: '10.5px', color: '#71717a', marginTop: '2px' }}>{inv.id} · {inv.date}</div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '16px', fontFamily: mono }}>
                    <span style={{ fontSize: '11px', color: '#10b981' }}>{inv.allowance}</span>
                    <span style={{ fontSize: '14px', fontWeight: '700', color: '#ffffff' }}>{inv.amount}</span>
                    <span style={{ fontSize: '9.5px', padding: '3px 7px', borderRadius: '4px', background: 'rgba(16,185,129,0.15)', color: '#10b981', fontWeight: '700' }}>{inv.status}</span>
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
        @media (max-width: 1080px) {
          .bil-split { grid-template-columns: 1fr; }
          .bil-grid-3 { grid-template-columns: 1fr; }
        }
        .sigma-mono-scroll { color-scheme: dark; }
        .sigma-mono-scroll::-webkit-scrollbar { width: 5px; height: 5px; }
        .sigma-mono-scroll::-webkit-scrollbar-track { background: #000000; }
        .sigma-mono-scroll::-webkit-scrollbar-button { display: none; width: 0; height: 0; }
        .sigma-mono-scroll::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.16); border-radius: 999px; }
        .sigma-mono-scroll::-webkit-scrollbar-thumb:hover { background: rgba(255,255,255,0.38); }
      `}</style>
    </div>
  );
}