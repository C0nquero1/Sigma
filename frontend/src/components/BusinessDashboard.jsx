import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
} from 'recharts';
import BrandMark from './BrandMark';
import { getAccessToken } from '../lib/supabaseClient';
import { PRESET_GROUPS, getPreset, listPresets, resolveModeId, formatPresetTitle } from '../lib/businessPresets';

const sans = "'Inter', 'SF Pro Display', -apple-system, BlinkMacSystemFont, sans-serif";
const mono = "'JetBrains Mono', 'Geist Mono', ui-monospace, SFMono-Regular, monospace";
const API_BASE = (import.meta?.env?.VITE_API_BASE_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');
const PROFILE_STORAGE_KEY = 'sigma_business_profile_v1';
const NOTIF_PREFS_STORAGE_KEY = 'sigma_business_notif_prefs_v1';
const DEFAULT_NOTIF_PREFS = {
  morningPulse: true,
  peakTime: true,
  streetFx: true,
  congestion: true,
  clearingDelta: true,
  browserPush: false,
};

const BUSINESS_TYPES = [
  'Retail & Consumer',
  'Wholesale & Distribution',
  'Food & Hospitality',
  'Electronics & Tech',
  'Apparel & Textiles',
  'Logistics & Mobility',
  'Financial & Agency',
  'Services & Clinics',
];

/* ============================================================================
   1. SLEEK MODERNIST ARCHITECTURAL SVG ICONS
   ============================================================================ */
const CornerReticles = ({ color = 'rgba(255, 255, 255, 0.22)', size = 8 }) => (
  <>
    <span style={{ position: 'absolute', top: -1, left: -1, width: size, height: size, borderTop: `1.5px solid ${color}`, borderLeft: `1.5px solid ${color}`, pointerEvents: 'none' }} />
    <span style={{ position: 'absolute', top: -1, right: -1, width: size, height: size, borderTop: `1.5px solid ${color}`, borderRight: `1.5px solid ${color}`, pointerEvents: 'none' }} />
    <span style={{ position: 'absolute', bottom: -1, left: -1, width: size, height: size, borderBottom: `1.5px solid ${color}`, borderLeft: `1.5px solid ${color}`, pointerEvents: 'none' }} />
    <span style={{ position: 'absolute', bottom: -1, right: -1, width: size, height: size, borderBottom: `1.5px solid ${color}`, borderRight: `1.5px solid ${color}`, pointerEvents: 'none' }} />
  </>
);

const Icons = {
  sigmaCore: (size = 18) => <BrandMark size={size} />,
  velocity: (size = 15) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="square">
      <path d="M2.5 13H6.5L9.5 5.5L13.5 18.5L16.5 11.5L18.5 13H21.5" />
      <rect x="20" y="12" width="2" height="2" fill="#10b981" stroke="none" />
    </svg>
  ),
  footfall: (size = 15) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="square">
      <circle cx="9.5" cy="8" r="3" />
      <path d="M3.5 19.5C3.5 16 6.2 14 9.5 14C12.8 14 15.5 16 15.5 19.5" />
      <circle cx="17.5" cy="9.5" r="2.2" stroke="#10b981" />
      <path d="M16.5 14.3C19 14.6 20.8 16.3 20.8 19.5" stroke="#10b981" />
    </svg>
  ),
  fx: (size = 15) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="square">
      <path d="M6.5 8H19M19 8L15.5 4.5M19 8L15.5 11.5" />
      <path d="M17.5 16H5M5 16L8.5 12.5M5 16L8.5 19.5" stroke="#10b981" />
    </svg>
  ),
  congestion: (size = 15) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="square">
      <circle cx="12" cy="12" r="2.2" fill="#10b981" stroke="none" />
      <circle cx="12" cy="12" r="6" strokeDasharray="2.5 2.5" />
      <circle cx="12" cy="12" r="9.8" strokeOpacity="0.45" />
    </svg>
  ),
  clearing: (size = 15) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="square">
      <rect x="3" y="4.5" width="18" height="15" rx="1.5" />
      <path d="M3 9.5H21" strokeOpacity="0.55" />
      <path d="M7.5 14.5H13M16.5 14.5H17.5" stroke="#10b981" strokeWidth="1.9" />
    </svg>
  ),
  playbook: (size = 15) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="square">
      <rect x="3.5" y="3.5" width="17" height="17" rx="1.5" />
      <path d="M8 9.5L10.2 11.7L15 7.2" stroke="#10b981" />
      <path d="M8 15.5H16" strokeOpacity="0.55" />
    </svg>
  ),
  synthesis: (size = 14) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="miter">
      <polygon points="12,2.5 21,19.5 3,19.5" />
      <circle cx="12" cy="14" r="1.5" fill="#10b981" stroke="none" />
    </svg>
  ),
  pointer: (size = 14) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="square">
      <polyline points="5 12 19 12" stroke="#10b981" />
      <polyline points="13 6 19 12 13 18" stroke="#10b981" />
    </svg>
  ),
  clock: (size = 12) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square">
      <circle cx="12" cy="12" r="9.5" strokeOpacity="0.65" />
      <path d="M12 7V12L15.5 14" stroke="#10b981" />
    </svg>
  ),
  pin: (size = 13) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="square">
      <path d="M12 21C12 21 18.5 14.6 18.5 9.5C18.5 5.9 15.6 3 12 3C8.4 3 5.5 5.9 5.5 9.5C5.5 14.6 12 21 12 21Z" />
      <circle cx="12" cy="9.5" r="2.2" stroke="#10b981" />
    </svg>
  ),
  refresh: (size = 14) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square">
      <path d="M20 11A8 8 0 0 0 6.3 5.3L4 7.5" />
      <polyline points="4 3.5 4 7.5 8 7.5" />
      <path d="M4 13A8 8 0 0 0 17.7 18.7L20 16.5" />
      <polyline points="20 20.5 20 16.5 16 16.5" />
    </svg>
  ),
  edit: (size = 13) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="square">
      <path d="M4 20H8L18.5 9.5L14.5 5.5L4 16V20Z" />
      <path d="M12.5 7.5L16.5 11.5" stroke="#10b981" />
    </svg>
  ),
  delta: (size = 13) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="miter">
      <path d="M12 3.5L21 19.5H3L12 3.5Z" />
      <path d="M12 9.5V14" stroke="#10b981" />
      <rect x="11.2" y="15.8" width="1.6" height="1.6" fill="#10b981" stroke="none" />
    </svg>
  ),
  plus: (size = 12) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="square">
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  ),
  bell: (size = 13) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="square">
      <path d="M18 9A6 6 0 0 0 6 9C6 15 3.5 17 3.5 17H20.5C20.5 17 18 15 18 9Z" />
      <path d="M10 20.5A2.2 2.2 0 0 0 14 20.5" stroke="#10b981" />
    </svg>
  ),
  advantage: (size = 15) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="square">
      <path d="M3.5 17.5L9.5 11.5L13.5 14.5L20.5 6.5" stroke="#10b981" />
      <polyline points="15.5 6.5 20.5 6.5 20.5 11.5" stroke="#10b981" />
      <line x1="3.5" y1="20.5" x2="20.5" y2="20.5" strokeOpacity="0.4" />
    </svg>
  ),
  arrowRight: (size = 15) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="square">
      <line x1="5" y1="12" x2="19" y2="12" />
      <polyline points="13 6 19 12 13 18" />
    </svg>
  ),
};

/* ============================================================================
   2. TELEMETRY FORMATTERS & LIVE LOCATION CLOCK
   ============================================================================ */
const normalizeStoredProfile = (raw) => {
  if (!raw || typeof raw !== 'object') return null;
  if (Array.isArray(raw.branches) && raw.branches.length > 0) {
    const activeId = raw.branches.some((b) => b.id === raw.activeBranchId)
      ? raw.activeBranchId
      : raw.branches[0].id;
    return { ...raw, activeBranchId: activeId };
  }
  if (!raw.businessName || !raw.location) return null;
  const hqBranch = {
    id: 'branch-hq',
    label: 'Primary',
    location: raw.location,
    products: raw.products || '',
    operatingHours: raw.operatingHours || '08:00 - 20:00',
    dailyTarget: raw.dailyTarget || '',
  };
  return {
    businessName: raw.businessName,
    businessType: raw.businessType || BUSINESS_TYPES[0],
    businessMode: raw.businessMode || resolveModeId(raw.businessType || ''),
    location: raw.location,
    products: raw.products || '',
    operatingHours: raw.operatingHours || '08:00 - 20:00',
    dailyTarget: raw.dailyTarget || '',
    focusGoal: raw.focusGoal || '',
    branches: [hqBranch],
    activeBranchId: hqBranch.id,
  };
};

const formatMoney = (amountLocal, currencyMode, localCurrency, fxRatePerUsd, compact = true) => {
  const num = Number(amountLocal);
  if (!Number.isFinite(num)) return '—';
  const isUsd = currencyMode === 'USD';
  const fx = Number(fxRatePerUsd) > 0 ? Number(fxRatePerUsd) : 1;
  const val = isUsd && localCurrency !== 'USD' ? num / fx : num;
  const activeCurr = isUsd ? 'USD' : (localCurrency || 'USD');
  const abs = Math.abs(val);
  const sym = activeCurr === 'USD' ? '$' : `${activeCurr} `;

  if (compact && abs >= 1_000_000_000) return `${sym}${(val / 1_000_000_000).toFixed(2)}B`;
  if (compact && abs >= 1_000_000) return `${sym}${(val / 1_000_000).toFixed(2)}M`;
  if (compact && abs >= 10_000) return `${sym}${(val / 1_000).toFixed(1)}K`;

  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: activeCurr,
      maximumFractionDigits: abs >= 100 ? 0 : 2,
    }).format(val);
  } catch {
    return `${sym}${val.toLocaleString('en-US', { maximumFractionDigits: abs >= 100 ? 0 : 2 })}`;
  }
};

const formatCompact = (n) => {
  const v = Number(n);
  if (!Number.isFinite(v)) return '—';
  if (Math.abs(v) >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (Math.abs(v) >= 10_000) return `${(v / 1_000).toFixed(1)}K`;
  return Math.round(v).toLocaleString('en-US');
};

const useLocationClock = (ianaTimezone, fallbackHour) => {
  const [clockText, setClockText] = useState('--:--');
  useEffect(() => {
    const update = () => {
      const tz = String(ianaTimezone || '').trim();
      if (tz && tz.includes('/')) {
        try {
          setClockText(
            new Intl.DateTimeFormat('en-GB', {
              timeZone: tz,
              hour: '2-digit',
              minute: '2-digit',
              hour12: false,
            }).format(new Date())
          );
          return;
        } catch {
          // fallback below
        }
      }
      if (fallbackHour != null) {
        setClockText(`${String(fallbackHour).padStart(2, '0')}:00`);
      } else {
        const now = new Date();
        setClockText(`${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`);
      }
    };
    update();
    const id = setInterval(update, 30000);
    return () => clearInterval(id);
  }, [ianaTimezone, fallbackHour]);
  return clockText;
};

/* ============================================================================
   3. REUSABLE ARCHITECTURAL UI PRIMITIVES
   ============================================================================ */
const ChartTooltip = ({ active, payload, label, valueFormatter }) => {
  if (!active || !payload || !payload.length) return null;
  return (
    <div
      style={{
        background: '#050706',
        border: '1px solid rgba(255,255,255,0.16)',
        borderRadius: '8px',
        padding: '10px 12px',
        boxShadow: '0 18px 40px rgba(0,0,0,0.85)',
      }}
    >
      <div style={{ fontFamily: mono, fontSize: '9.5px', color: '#71717a', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '7px' }}>
        {label}
      </div>
      {payload.map((entry, idx) => (
        <div key={idx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', marginBottom: idx === payload.length - 1 ? 0 : '5px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: '6px', height: '6px', borderRadius: '1px', background: entry.color || '#ffffff' }} />
            <span style={{ fontSize: '11.5px', color: '#d4d4d8', fontFamily: sans }}>{entry.name}</span>
          </div>
          <span style={{ fontSize: '12px', color: '#ffffff', fontWeight: '700', fontFamily: mono, fontVariantNumeric: 'tabular-nums' }}>
            {valueFormatter ? valueFormatter(entry.value, entry.name) : entry.value}
          </span>
        </div>
      ))}
    </div>
  );
};

const SegmentToggle = ({ options, active, onChange }) => (
  <div
    style={{
      display: 'inline-flex',
      background: '#0a0a0a',
      border: '1px solid rgba(255,255,255,0.1)',
      borderRadius: '7px',
      padding: '2px',
      gap: '2px',
    }}
  >
    {options.map((opt) => {
      const isAct = active === opt.id;
      return (
        <button
          key={opt.id}
          type="button"
          onClick={() => onChange(opt.id)}
          style={{
            border: 'none',
            borderRadius: '5px',
            padding: '5px 10px',
            fontSize: '10px',
            fontFamily: mono,
            fontWeight: '700',
            letterSpacing: '0.05em',
            cursor: 'pointer',
            background: isAct ? '#ffffff' : 'transparent',
            color: isAct ? '#000000' : '#71717a',
            transition: 'all 0.18s ease',
          }}
        >
          {opt.label}
        </button>
      );
    })}
  </div>
);

const SectionAISynthesis = ({ sectionTag, interpretation, pointer }) => (
  <div
    className="biz-synth-grid"
    style={{
      marginTop: '16px',
      position: 'relative',
      background: '#060807',
      border: '1px solid rgba(255,255,255,0.09)',
      borderLeft: '2px solid #10b981',
      borderRadius: '10px',
      padding: '22px 26px',
      display: 'grid',
      gridTemplateColumns: '1.45fr 1fr',
      gap: '28px',
    }}
  >
    <div>
      <div
        style={{
          fontSize: '10px',
          color: '#ffffff',
          fontFamily: mono,
          textTransform: 'uppercase',
          letterSpacing: '0.1em',
          fontWeight: '700',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          marginBottom: '10px',
        }}
      >
        {Icons.synthesis(13)}
        {sectionTag} // AI SYNTHESIS &amp; WHAT IT MEANS
      </div>
      <div style={{ fontSize: '13.5px', color: '#d4d4d8', lineHeight: '1.7', fontFamily: sans, fontWeight: '400' }}>
        {interpretation}
      </div>
    </div>

    <div className="biz-synth-right" style={{ borderLeft: '1px solid rgba(255,255,255,0.08)', paddingLeft: '26px' }}>
      <div
        style={{
          fontSize: '10px',
          color: '#10b981',
          fontFamily: mono,
          textTransform: 'uppercase',
          letterSpacing: '0.1em',
          fontWeight: '700',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          marginBottom: '10px',
        }}
      >
        {Icons.pointer(13)}
        BUSINESS POINTER // TODAY&apos;S MOVE
      </div>
      <div style={{ fontSize: '13.5px', color: '#ffffff', lineHeight: '1.68', fontFamily: sans, fontWeight: '600' }}>
        {pointer}
      </div>
    </div>
  </div>
);

const inputStyle = {
  width: '100%',
  background: '#000000',
  border: '1px solid rgba(255, 255, 255, 0.12)',
  padding: '12px 14px',
  borderRadius: '8px',
  color: '#ffffff',
  fontSize: '13.5px',
  fontFamily: sans,
  outline: 'none',
  boxSizing: 'border-box',
  transition: 'border-color 0.18s ease',
};

const AddBranchModal = ({ isOpen, defaultProducts, onAdd, onClose }) => {
  const [label, setLabel] = useState('');
  const [location, setLocation] = useState('');
  const [products, setProducts] = useState(defaultProducts || '');
  const [dailyTarget, setDailyTarget] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    if (isOpen) {
      setLabel('');
      setLocation('');
      setProducts(defaultProducts || '');
      setDailyTarget('');
      setErr('');
    }
  }, [isOpen, defaultProducts]);

  if (!isOpen) return null;

  const submit = (e) => {
    e.preventDefault();
    if (!location.trim()) {
      setErr('Enter the exact street, market, or city for this branch.');
      return;
    }
    onAdd({
      id: `branch-${Date.now()}`,
      label: label.trim() || location.trim().split(',')[0],
      location: location.trim(),
      products: products.trim(),
      operatingHours: '08:00 - 20:00',
      dailyTarget: dailyTarget.trim(),
    });
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex: 200,
        background: 'rgba(0, 0, 0, 0.82)', backdropFilter: 'blur(12px)',
        display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '24px',
      }}
    >
      <form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'relative', width: '100%', maxWidth: '500px',
          background: '#060606', border: '1px solid rgba(255,255,255,0.14)',
          borderRadius: '12px', padding: '28px', boxShadow: '0 30px 80px rgba(0,0,0,0.9)',
          display: 'flex', flexDirection: 'column', gap: '18px',
        }}
      >
        <CornerReticles color="rgba(16, 185, 129, 0.6)" size={8} />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
          <div>
            <div style={{ fontFamily: mono, fontSize: '9.5px', color: '#10b981', letterSpacing: '0.1em', fontWeight: '700', marginBottom: '4px' }}>
              MULTI-LOCATION // ADD BRANCH
            </div>
            <h3 style={{ fontSize: '18px', fontWeight: '700', color: '#ffffff', margin: 0, letterSpacing: '-0.025em' }}>
              Add Another Business Location
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ background: 'transparent', border: '1px solid rgba(255,255,255,0.14)', borderRadius: '5px', color: '#a1a1aa', padding: '4px 9px', fontFamily: mono, fontSize: '10px', cursor: 'pointer' }}
          >
            ESC
          </button>
        </div>

        <div>
          <label style={{ display: 'block', fontFamily: mono, fontSize: '9.5px', color: '#a1a1aa', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '7px' }}>
            Branch Name / Label
          </label>
          <input type="text" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Victoria Island Branch, Sabon Gari Outlet" className="biz-input" style={inputStyle} />
        </div>

        <div>
          <label style={{ display: 'block', fontFamily: mono, fontSize: '9.5px', color: '#a1a1aa', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '7px' }}>
            Exact Street, Market or City Location *
          </label>
          <input type="text" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="e.g. Balogun Market, Lagos or Kano, Nigeria" className="biz-input" style={inputStyle} />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
          <div>
            <label style={{ display: 'block', fontFamily: mono, fontSize: '9.5px', color: '#a1a1aa', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '7px' }}>
              Branch Products (Optional)
            </label>
            <input type="text" value={products} onChange={(e) => setProducts(e.target.value)} placeholder="Same as HQ" className="biz-input" style={inputStyle} />
          </div>
          <div>
            <label style={{ display: 'block', fontFamily: mono, fontSize: '9.5px', color: '#a1a1aa', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '7px' }}>
              Daily Target (Optional)
            </label>
            <input type="text" value={dailyTarget} onChange={(e) => setDailyTarget(e.target.value)} placeholder="e.g. 500k / day" className="biz-input" style={{ ...inputStyle, fontFamily: mono, fontSize: '12.5px' }} />
          </div>
        </div>

        {err && (
          <div style={{ fontFamily: mono, fontSize: '10.5px', color: '#e4e4e7', background: '#0e0e0e', border: '1px solid rgba(255,255,255,0.16)', borderRadius: '6px', padding: '8px 11px' }}>
            // {err}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '4px' }}>
          <button type="button" onClick={onClose} style={{ background: 'transparent', border: '1px solid rgba(255,255,255,0.16)', color: '#d4d4d8', borderRadius: '7px', padding: '10px 16px', fontSize: '12.5px', fontWeight: '600', fontFamily: sans, cursor: 'pointer' }}>
            Cancel
          </button>
          <button type="submit" className="biz-primary-btn" style={{ background: '#ffffff', color: '#000000', border: 'none', borderRadius: '7px', padding: '10px 18px', fontSize: '12.5px', fontWeight: '700', fontFamily: sans, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
            Lock Branch Telemetry {Icons.arrowRight(13)}
          </button>
        </div>
      </form>
    </div>
  );
};

const NotificationsDrawer = ({
  isOpen, onClose, alerts, prefs, onTogglePref,
  onToggleBrowserPush, onMarkAllRead, branchLabel, browserPermission,
}) => {
  if (!isOpen) return null;

  const prefItems = [
    { key: 'morningPulse', label: 'Morning Pulse', sub: 'Daily opening cashflow & 24H forecast' },
    { key: 'peakTime', label: 'Peak Time Surge', sub: 'Alert ahead of corridor peak occupancy' },
    { key: 'streetFx', label: 'Street FX Shifts', sub: 'Live effective rate & spot spread alerts' },
    { key: 'congestion', label: 'Congestion & Weather', sub: 'Perimeter friction & rainfall impact' },
    { key: 'clearingDelta', label: 'Clearing & Reality Delta', sub: 'Street ticket shifts vs baseline' },
  ];

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex: 180,
        background: 'rgba(0, 0, 0, 0.65)', backdropFilter: 'blur(6px)',
        display: 'flex', justifyContent: 'flex-end', padding: '20px',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="sigma-mono-scroll"
        style={{
          position: 'relative', width: '100%', maxWidth: '430px', maxHeight: 'calc(100vh - 40px)',
          overflowY: 'auto', background: '#050706', border: '1px solid rgba(255,255,255,0.14)',
          borderRadius: '12px', padding: '22px', boxShadow: '0 28px 70px rgba(0,0,0,0.92)',
          display: 'flex', flexDirection: 'column', gap: '18px',
        }}
      >
        <CornerReticles color="rgba(16, 185, 129, 0.55)" size={7} />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '14px', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
          <div>
            <div style={{ fontFamily: mono, fontSize: '9.5px', color: '#10b981', fontWeight: '700', letterSpacing: '0.1em' }}>
              LIVE ALERTS // {String(branchLabel || 'ACTIVE').toUpperCase()}
            </div>
            <div style={{ fontSize: '16px', fontWeight: '700', color: '#ffffff', marginTop: '3px', letterSpacing: '-0.02em' }}>
              Daily Pulse &amp; Notifications
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button type="button" onClick={onMarkAllRead} style={{ background: 'transparent', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '5px', color: '#d4d4d8', padding: '4px 8px', fontFamily: mono, fontSize: '9.5px', cursor: 'pointer' }}>
              MARK READ
            </button>
            <button type="button" onClick={onClose} style={{ background: 'transparent', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '5px', color: '#a1a1aa', padding: '4px 8px', fontFamily: mono, fontSize: '9.5px', cursor: 'pointer' }}>
              CLOSE
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {alerts.length === 0 ? (
            <div style={{ background: '#0a0a0a', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '8px', padding: '16px', fontFamily: mono, fontSize: '11px', color: '#71717a', textAlign: 'center' }}>
              // All notification channels are paused. Toggle channels below.
            </div>
          ) : (
            alerts.map((al) => (
              <div
                key={al.id}
                style={{
                  background: '#0a0c0b', border: '1px solid rgba(255,255,255,0.08)',
                  borderLeft: `2px solid ${al.accent ? '#10b981' : '#ffffff'}`,
                  borderRadius: '8px', padding: '13px 14px', display: 'flex', flexDirection: 'column', gap: '5px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontFamily: mono, fontSize: '9px' }}>
                  <span style={{ color: al.accent ? '#10b981' : '#ffffff', fontWeight: '700', letterSpacing: '0.07em' }}>{al.category}</span>
                  <span style={{ color: '#71717a' }}>{al.schedule}</span>
                </div>
                <div style={{ fontSize: '13px', fontWeight: '600', color: '#ffffff', lineHeight: 1.35 }}>{al.title}</div>
                <div style={{ fontSize: '12px', color: '#a1a1aa', lineHeight: 1.5 }}>{al.body}</div>
              </div>
            ))
          )}
        </div>

        <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2px' }}>
            <span style={{ fontFamily: mono, fontSize: '9.5px', color: '#71717a', letterSpacing: '0.1em', fontWeight: '700' }}>ALERT CHANNELS</span>
            <button
              type="button"
              onClick={onToggleBrowserPush}
              style={{
                background: prefs.browserPush ? '#ffffff' : 'transparent',
                color: prefs.browserPush ? '#000000' : '#d4d4d8',
                border: '1px solid rgba(255,255,255,0.2)',
                borderRadius: '5px', padding: '4px 9px', fontFamily: mono, fontSize: '9px', fontWeight: '700', cursor: 'pointer',
              }}
            >
              {prefs.browserPush && browserPermission === 'granted' ? 'BROWSER PUSH: ON' : 'ENABLE BROWSER PUSH'}
            </button>
          </div>

          {prefItems.map((item) => {
            const enabled = Boolean(prefs[item.key]);
            return (
              <div
                key={item.key}
                onClick={() => onTogglePref(item.key)}
                style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px',
                  background: '#090909', border: '1px solid rgba(255,255,255,0.06)',
                  borderRadius: '7px', padding: '10px 12px', cursor: 'pointer',
                }}
              >
                <div>
                  <div style={{ fontSize: '12.5px', fontWeight: '600', color: '#ffffff' }}>{item.label}</div>
                  <div style={{ fontSize: '11px', color: '#71717a', marginTop: '2px' }}>{item.sub}</div>
                </div>
                <div
                  style={{
                    width: '34px', height: '18px', borderRadius: '100px',
                    background: enabled ? '#10b981' : '#27272a', padding: '2px',
                    display: 'flex', alignItems: 'center', justifyContent: enabled ? 'flex-end' : 'flex-start',
                    transition: 'all 0.18s ease', flexShrink: 0,
                  }}
                >
                  <span style={{ width: '14px', height: '14px', borderRadius: '50%', background: enabled ? '#000000' : '#a1a1aa' }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   4. VIEW 1: BUSINESS ONBOARDING / CALIBRATION FORM
   ============================================================================ */
const BusinessSetupView = ({ initialProfile, onSubmit, onCancel }) => {
  const [businessName, setBusinessName] = useState(initialProfile?.businessName || '');
  const [businessMode, setBusinessMode] = useState(() => {
    const r = resolveModeId(initialProfile?.businessMode || initialProfile?.businessType || '');
    return r === 'general' ? 'retail_operator' : r;
  });
  const [businessType, setBusinessType] = useState(
    initialProfile?.businessType || getPreset(initialProfile?.businessMode || 'retail_operator').label
  );
  const selectedPreset = getPreset(businessMode);
  const [location, setLocation] = useState(initialProfile?.location || '');
  const [products, setProducts] = useState(initialProfile?.products || '');
  const [operatingHours, setOperatingHours] = useState(initialProfile?.operatingHours || '08:00 - 20:00');
  const [dailyTarget, setDailyTarget] = useState(initialProfile?.dailyTarget || '');
  const [focusGoal, setFocusGoal] = useState(
    initialProfile?.focusGoal || 'Maximize peak footfall conversion, dynamic clearing prices & restock timing'
  );
  const [validationMsg, setValidationMsg] = useState('');

  const setupInputStyle = {
    ...inputStyle,
    padding: '8px 11px',
    borderRadius: '6px',
    fontSize: '12px',
  };

  const handleLaunch = (e) => {
    e.preventDefault();
    if (!businessName.trim() || !location.trim()) {
      setValidationMsg('Enter both your business name and exact street, market, or city location to lock live telemetry.');
      return;
    }
    setValidationMsg('');
    const existingBranches = Array.isArray(initialProfile?.branches) ? initialProfile.branches : [];
    const primaryBranch = {
      id: existingBranches[0]?.id || 'branch-hq',
      label: existingBranches[0]?.label || 'Primary',
      location: location.trim(),
      products: products.trim(),
      operatingHours: operatingHours.trim(),
      dailyTarget: dailyTarget.trim(),
    };
    const nextBranches = existingBranches.length > 1
      ? [primaryBranch, ...existingBranches.slice(1)]
      : [primaryBranch];

    onSubmit({
      businessName: businessName.trim(),
      businessType: businessType.trim() || selectedPreset.label,
      businessMode,
      location: location.trim(),
      products: products.trim(),
      operatingHours: operatingHours.trim(),
      dailyTarget: dailyTarget.trim(),
      focusGoal: focusGoal.trim(),
      branches: nextBranches,
      activeBranchId: primaryBranch.id,
    });
  };

  return (
    <div
      className="sigma-mono-scroll"
      style={{
        flex: 1,
        height: '100vh',
        background: '#000000',
        color: '#ffffff',
        fontFamily: sans,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'flex-start',
        padding: '20px 3vw',
        overflowY: 'auto',
        position: 'relative',
        boxSizing: 'border-box',
      }}
    >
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

      <form
        onSubmit={handleLaunch}
        style={{
          position: 'relative',
          zIndex: 1,
          width: '100%',
          maxWidth: '660px',
          margin: 'auto',
          background: '#060606',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          borderRadius: '11px',
          padding: '22px 26px',
          boxShadow: '0 28px 72px rgba(0,0,0,0.9)',
          animation: 'fadeIn 0.45s ease-out backwards',
        }}
      >
        <CornerReticles color="rgba(16, 185, 129, 0.55)" size={8} />

        {/* Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: '14px',
            paddingBottom: '14px',
            marginBottom: '16px',
            borderBottom: '1px solid rgba(255,255,255,0.08)',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '7px',
                background: '#0b0e0d',
                border: '1px solid rgba(255,255,255,0.16)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {Icons.sigmaCore(16)}
            </div>
            <div>
              <div style={{ fontFamily: mono, fontSize: '9px', color: '#10b981', letterSpacing: '0.12em', marginBottom: '3px', fontWeight: '700' }}>
                BUSINESS INTELLIGENCE // REAL-TIME CALIBRATION
              </div>
              <h1 style={{ fontSize: '18px', fontWeight: '700', color: '#ffffff', letterSpacing: '-0.03em', margin: 0 }}>
                Configure Your Live Business Feed
              </h1>
              <p style={{ fontSize: '11.5px', color: '#a1a1aa', margin: '3px 0 0 0', lineHeight: 1.45 }}>
                Tell 1ntegr what you operate and where you operate. We lock live street FX, congestion, clearing prices, footfall, and cashflow around your exact corridor.
              </p>
            </div>
          </div>

          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              style={{
                background: 'transparent',
                border: '1px solid rgba(255,255,255,0.14)',
                borderRadius: '6px',
                color: '#a1a1aa',
                padding: '5px 10px',
                fontFamily: mono,
                fontSize: '9.5px',
                fontWeight: '600',
                cursor: 'pointer',
              }}
            >
              CANCEL
            </button>
          )}
        </div>

        {/* Business Mode Quick-Select Pills (9 Personalized Presets) */}
        <div style={{ marginBottom: '14px' }}>
          <label style={{ display: 'block', fontFamily: mono, fontSize: '9px', color: '#a1a1aa', textTransform: 'uppercase', letterSpacing: '0.09em', marginBottom: '7px', fontWeight: '600' }}>
            01 // Business Mode &amp; Intelligence Lens
          </label>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {PRESET_GROUPS.map((grp) => {
              const items = listPresets(false).filter((pr) => pr.group === grp);
              if (!items.length) return null;
              return (
                <div key={grp}>
                  <div style={{ fontFamily: mono, fontSize: '8.5px', color: '#71717a', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '5px' }}>{grp}</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {items.map((pr) => {
                      const selected = businessMode === pr.id;
                      return (
                        <button key={pr.id} type="button" title={pr.description}
                          onClick={() => { setBusinessMode(pr.id); setBusinessType(pr.label); }}
                          style={{
                            padding: '5px 10px', borderRadius: '6px', fontSize: '11px',
                            fontWeight: selected ? '700' : '500', fontFamily: sans, cursor: 'pointer',
                            background: selected ? '#ffffff' : '#0a0a0a', color: selected ? '#000000' : '#a1a1aa',
                            border: selected ? '1px solid #ffffff' : '1px solid rgba(255,255,255,0.09)',
                            transition: 'all 0.16s ease',
                          }}>
                          {pr.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
          {selectedPreset?.description && (
            <div style={{ marginTop: '7px', fontFamily: sans, fontSize: '11px', color: '#71717a', lineHeight: 1.4 }}>
              <span style={{ color: '#10b981', fontFamily: mono, fontSize: '9.5px', fontWeight: '700', marginRight: '6px' }}>LENS:</span>
              {selectedPreset.description}
            </div>
          )}
        </div>

        {/* Two-Column Parameters */}
        <div className="biz-setup-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 14px', marginBottom: '14px' }}>
          <div>
            <label style={{ display: 'block', fontFamily: mono, fontSize: '9px', color: '#a1a1aa', textTransform: 'uppercase', letterSpacing: '0.09em', marginBottom: '5px', fontWeight: '600' }}>
              02 // Business Name *
            </label>
            <input
              type="text"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="e.g. Kano Textile Depot, Meridian Cafe"
              className="biz-input"
              style={setupInputStyle}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontFamily: mono, fontSize: '9px', color: '#a1a1aa', textTransform: 'uppercase', letterSpacing: '0.09em', marginBottom: '5px', fontWeight: '600' }}>
              03 // Exact Street, Market or City Location *
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. Wuse Market, Abuja or Oxford Street, London"
              className="biz-input"
              style={setupInputStyle}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontFamily: mono, fontSize: '9px', color: '#a1a1aa', textTransform: 'uppercase', letterSpacing: '0.09em', marginBottom: '5px', fontWeight: '600' }}>
              04 // Core Products / Offerings
            </label>
            <input
              type="text"
              value={products}
              onChange={(e) => setProducts(e.target.value)}
              placeholder="e.g. Wholesale fabrics, smartphones, groceries, coffee"
              className="biz-input"
              style={setupInputStyle}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontFamily: mono, fontSize: '9px', color: '#a1a1aa', textTransform: 'uppercase', letterSpacing: '0.09em', marginBottom: '5px', fontWeight: '600' }}>
              05 // Trading Hours &amp; Daily Target (Optional)
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <input
                type="text"
                value={operatingHours}
                onChange={(e) => setOperatingHours(e.target.value)}
                placeholder="08:00 - 20:00"
                className="biz-input"
                style={{ ...setupInputStyle, fontFamily: mono, fontSize: '11px' }}
              />
              <input
                type="text"
                value={dailyTarget}
                onChange={(e) => setDailyTarget(e.target.value)}
                placeholder="Target / day"
                className="biz-input"
                style={{ ...setupInputStyle, fontFamily: mono, fontSize: '11px' }}
              />
            </div>
          </div>
        </div>

        <div style={{ marginBottom: '16px' }}>
          <label style={{ display: 'block', fontFamily: mono, fontSize: '9px', color: '#a1a1aa', textTransform: 'uppercase', letterSpacing: '0.09em', marginBottom: '5px', fontWeight: '600' }}>
            06 // Primary Operational Focus
          </label>
          <input
            type="text"
            value={focusGoal}
            onChange={(e) => setFocusGoal(e.target.value)}
            placeholder="e.g. Track street FX impact on restocking, optimize staffing around footfall peaks"
            className="biz-input"
            style={setupInputStyle}
          />
        </div>

        {validationMsg && (
          <div
            style={{
              marginBottom: '12px',
              padding: '8px 11px',
              borderRadius: '6px',
              background: '#0d0d0d',
              border: '1px solid rgba(255,255,255,0.2)',
              fontFamily: mono,
              fontSize: '10px',
              color: '#e4e4e7',
            }}
          >
            // {validationMsg}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <div style={{ fontFamily: mono, fontSize: '9px', color: '#71717a' }}>
            LIVE SENSORS // STREET FX · CONGESTION · CLEARING · FOOTFALL · CASHFLOW
          </div>
          <button
            type="submit"
            className="biz-primary-btn"
            style={{
              background: '#ffffff',
              color: '#000000',
              border: 'none',
              padding: '9px 18px',
              borderRadius: '7px',
              fontSize: '12px',
              fontWeight: '700',
              fontFamily: sans,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              transition: 'all 0.18s ease',
            }}
          >
            Generate Live Business Dashboard
            {Icons.arrowRight(13)}
          </button>
        </div>
      </form>
    </div>
  );
};

/* ============================================================================
   5. VIEW 2: LIVE TELEMETRY HANDSHAKE LOADER
   ============================================================================ */
const DiagnosticTelemetryLoader = ({ profile, activeBranch }) => {
  const [stepIdx, setStepIdx] = useState(0);
  const locLabel = activeBranch?.location || profile?.location || 'corridor';
  const prodLabel = activeBranch?.products || profile?.products || profile?.businessType || 'sector';

  const steps = useMemo(
    () => [
      `Locking H3 spatial perimeter around ${locLabel}...`,
      `Pulling live street FX, official spot & settlement rails...`,
      `Measuring hourly footfall, dwell kinematics & perimeter congestion...`,
      `Scraping empirical clearing prices for ${prodLabel}...`,
      `Compiling AI synthesis & daily operational pointers for ${profile?.businessName || 'your business'}...`,
    ],
    [locLabel, prodLabel, profile]
  );

  useEffect(() => {
    const id = setInterval(() => {
      setStepIdx((prev) => (prev < steps.length - 1 ? prev + 1 : prev));
    }, 950);
    return () => clearInterval(id);
  }, [steps.length]);

  return (
    <div
      className="biz-loader-shell"
      style={{
        flex: 1,
        width: '100%',
        height: '100%',
        minHeight: 0,
        background: '#000000',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        padding: '24px',
        fontFamily: sans,
        boxSizing: 'border-box',
        overflowY: 'auto',
      }}
    >
      <div
        className="biz-loader-card"
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: '460px',
          background: '#060606',
          border: '1px solid rgba(255,255,255,0.12)',
          borderRadius: '11px',
          padding: '22px 24px',
          overflow: 'hidden',
          boxSizing: 'border-box',
        }}
      >
        <CornerReticles color="rgba(16, 185, 129, 0.55)" size={8} />
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '2px',
            background: 'linear-gradient(90deg, transparent, #10b981, #ffffff, transparent)',
            animation: 'shimmer 1.6s infinite linear',
          }}
        />

        <div
          className="biz-loader-head"
          style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}
        >
          <div
            className="biz-loader-icon"
            style={{
              width: '34px',
              height: '34px',
              borderRadius: '7px',
              background: '#0b0e0d',
              border: '1px solid rgba(16,185,129,0.4)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            {Icons.sigmaCore(16)}
          </div>
          <div style={{ minWidth: 0 }}>
            <div
              className="biz-loader-eyebrow"
              style={{
                fontFamily: mono,
                fontSize: '9px',
                color: '#10b981',
                letterSpacing: '0.11em',
                fontWeight: '700',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              LIVE SENSOR UPLINK // {locLabel.toUpperCase()}
            </div>
            <div
              className="biz-loader-title"
              style={{
                fontSize: '15px',
                fontWeight: '700',
                color: '#ffffff',
                letterSpacing: '-0.02em',
                marginTop: '2px',
                lineHeight: 1.25,
              }}
            >
              Calibrating {profile?.businessName}
            </div>
          </div>
        </div>

        <div
          className="biz-loader-log"
          style={{
            background: '#000000',
            border: '1px solid rgba(255,255,255,0.07)',
            borderRadius: '8px',
            padding: '13px 14px',
            display: 'flex',
            flexDirection: 'column',
            gap: '7px',
            minHeight: '112px',
          }}
        >
          {steps.slice(0, stepIdx + 1).map((line, i) => (
            <div
              key={i}
              className="biz-loader-line"
              style={{
                fontFamily: mono,
                fontSize: '10.5px',
                color: i === stepIdx ? '#ffffff' : '#71717a',
                display: 'flex',
                gap: '8px',
                lineHeight: 1.4,
              }}
            >
              <span style={{ color: i === stepIdx ? '#10b981' : '#52525b', flexShrink: 0 }}>
                [{String(i + 1).padStart(2, '0')}]
              </span>
              <span>{line}</span>
            </div>
          ))}
        </div>
      </div>
      <style>{`
        @keyframes shimmer { 0% { transform: translateX(-100%); } 100% { transform: translateX(100%); } }
        @media (max-width: 768px) {
          .biz-loader-shell { padding: 16px !important; }
          .biz-loader-card { max-width: 340px !important; padding: 15px 16px !important; border-radius: 10px !important; }
          .biz-loader-head { gap: 10px !important; margin-bottom: 12px !important; }
          .biz-loader-icon { width: 28px !important; height: 28px !important; }
          .biz-loader-eyebrow { font-size: 8.5px !important; letter-spacing: 0.09em !important; }
          .biz-loader-title { font-size: 13.5px !important; }
          .biz-loader-log { padding: 11px 12px !important; gap: 6px !important; min-height: 0 !important; max-height: 44vh; overflow-y: auto; }
          .biz-loader-line { font-size: 9.8px !important; gap: 7px !important; line-height: 1.38 !important; }
        }
      `}</style>
    </div>
  );
};

/* ============================================================================
   6. MAIN BUSINESS DASHBOARD COMPONENT
   ============================================================================ */
export default function BusinessDashboard() {
  const [profile, setProfile] = useState(() => {
    try {
      const saved = localStorage.getItem(PROFILE_STORAGE_KEY);
      return saved ? normalizeStoredProfile(JSON.parse(saved)) : null;
    } catch {
      return null;
    }
  });

  const [notifPrefs, setNotifPrefs] = useState(() => {
    try {
      const saved = localStorage.getItem(NOTIF_PREFS_STORAGE_KEY);
      return saved ? { ...DEFAULT_NOTIF_PREFS, ...JSON.parse(saved) } : DEFAULT_NOTIF_PREFS;
    } catch {
      return DEFAULT_NOTIF_PREFS;
    }
  });

  const [viewMode, setViewMode] = useState(() => (profile ? 'loading' : 'setup'));
  const [branchScans, setBranchScans] = useState({});
  const [branchCompletedActions, setBranchCompletedActions] = useState({});
  const [errorMsg, setErrorMsg] = useState('');
  const [errorCode, setErrorCode] = useState(null);
  const inFlightScanRef = useRef(null);
  const [activeNav, setActiveNav] = useState(() => {
    try {
      const prof = JSON.parse(localStorage.getItem(PROFILE_STORAGE_KEY) || 'null');
      const ord = getPreset(prof?.businessMode || prof?.businessType || '')?.dashboard?.section_order;
      return Array.isArray(ord) && ord[0] ? ord[0] : 'velocity';
    } catch { return 'velocity'; }
  });
  const [cashChartRange, setCashChartRange] = useState('7D');
  const [currencyMode, setCurrencyMode] = useState('LOCAL');
  const [updateStatus, setUpdateStatus] = useState('idle');
  const [lastSync, setLastSync] = useState('');

  const [addBranchOpen, setAddBranchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [unreadAlerts, setUnreadAlerts] = useState(true);
  const [serverPulseNotifications, setServerPulseNotifications] = useState([]);
  const notifPrefsRef = useRef(notifPrefs);
  const profileRef = useRef(profile);
  useEffect(() => { notifPrefsRef.current = notifPrefs; }, [notifPrefs]);
  useEffect(() => { profileRef.current = profile; }, [profile]);
  const [browserPermission, setBrowserPermission] = useState(() =>
    typeof window !== 'undefined' && 'Notification' in window ? window.Notification.permission : 'unsupported'
  );

  const branches = useMemo(() => (Array.isArray(profile?.branches) ? profile.branches : []), [profile]);
  const activeBranch = useMemo(() => {
    if (!branches.length) return null;
    return branches.find((b) => b.id === profile?.activeBranchId) || branches[0];
  }, [branches, profile?.activeBranchId]);

  const activeBranchId = activeBranch?.id || 'branch-hq';
  const scanData = branchScans[activeBranchId] || null;
  const completedActions = branchCompletedActions[activeBranchId] || {};

  const syncPulseSettingsToServer = useCallback(async (nextProfile, nextPrefs) => {
    try {
      const token = await getAccessToken();
      if (!token) return;
      const prof = nextProfile || profileRef.current;
      const prefs = nextPrefs || notifPrefsRef.current;
      await fetch(`${API_BASE}/api/v1/billing/pulse-settings`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          businessName: prof?.businessName || '',
          businessType: prof?.businessType || '',
          businessMode: prof?.businessMode || resolveModeId(prof?.businessType || ''),
          branches: Array.isArray(prof?.branches) ? prof.branches : [],
          activeBranchId: prof?.activeBranchId || prof?.branches?.[0]?.id || 'branch-hq',
          notifPrefs: prefs || DEFAULT_NOTIF_PREFS,
        }),
      });
    } catch {
      // ignore offline sync errors
    }
  }, []);

  const persistProfile = useCallback((nextProfile) => {
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(nextProfile));
    } catch {
      // ignore storage limits
    }
    setProfile(nextProfile);
    try { window.dispatchEvent(new Event('sigma:preset-updated')); } catch {}
    syncPulseSettingsToServer(nextProfile, null);
  }, [syncPulseSettingsToServer]);

  useEffect(() => {
    let cancelled = false;
    const hydratePulseFromServer = async () => {
      try {
        const token = await getAccessToken();
        if (!token) return;
        const res = await fetch(`${API_BASE}/api/v1/billing/pulse-settings`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok || cancelled) return;
        const data = await res.json().catch(() => ({}));
        const srvSettings = data?.settings;
        const srvNotifs = Array.isArray(data?.notifications) ? data.notifications : [];

        if (srvNotifs.length > 0 && !cancelled) {
          setServerPulseNotifications(
            srvNotifs.map((n) => ({
              id: `srv-${n.id}`,
              category: n.category || 'MORNING PULSE',
              schedule: n.schedule || 'SCHEDULED',
              accent: n.accent !== false,
              title: n.title || '',
              body: n.body || '',
              isRead: Boolean(n.is_read),
            }))
          );
          if (srvNotifs.some((n) => !n.is_read)) {
            setUnreadAlerts(true);
          }
        }

        if (srvSettings && !cancelled) {
          if (srvSettings.notif_prefs && typeof srvSettings.notif_prefs === 'object') {
            const mergedPrefs = { ...DEFAULT_NOTIF_PREFS, ...srvSettings.notif_prefs };
            setNotifPrefs(mergedPrefs);
            try { localStorage.setItem(NOTIF_PREFS_STORAGE_KEY, JSON.stringify(mergedPrefs)); } catch {}
          }
          if (!profileRef.current && Array.isArray(srvSettings.branches) && srvSettings.branches.length > 0) {
            const primary = srvSettings.branches[0];
            const restored = {
              businessName: srvSettings.business_name || 'Business Workspace',
              businessType: srvSettings.business_type || BUSINESS_TYPES[0],
              businessMode: srvSettings.business_mode || resolveModeId(srvSettings.business_type || ''),
              location: primary.location || '',
              products: primary.products || '',
              operatingHours: primary.operatingHours || '08:00 - 20:00',
              dailyTarget: primary.dailyTarget || '',
              focusGoal: 'Maximize peak footfall conversion, dynamic clearing prices & restock timing',
              branches: srvSettings.branches,
              activeBranchId: srvSettings.active_branch_id || primary.id,
            };
            try { localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(restored)); } catch {}
            setProfile(restored);
            try { window.dispatchEvent(new Event('sigma:preset-updated')); } catch {}
            setViewMode('loading');
          } else if (profileRef.current && (!Array.isArray(srvSettings.branches) || srvSettings.branches.length === 0)) {
            syncPulseSettingsToServer(profileRef.current, notifPrefsRef.current);
          }
        } else if (profileRef.current && !cancelled) {
          syncPulseSettingsToServer(profileRef.current, notifPrefsRef.current);
        }
      } catch {
        // ignore network errors
      }
    };
    hydratePulseFromServer();
    return () => {
      cancelled = true;
    };
  }, [syncPulseSettingsToServer]);

  const buildBusinessPrompt = (biz, branch) => {
    const loc = branch?.location || biz.location;
    const prod = branch?.products || biz.products;
    const productPart = prod ? ` focusing on ${prod}` : '';
    const modeId = resolveModeId(biz?.businessMode || biz?.businessType || '');
    const modeLabel = modeId !== 'general' ? getPreset(modeId)?.label || biz.businessType : biz.businessType;
    return `Live daily business telemetry for ${biz.businessName} (${modeLabel}${productPart}) in ${loc}: real-time hourly cashflow, footfall, congestion, street FX, clearing prices and commercial actions`;
  };

  const dispatchBrowserNotification = useCallback(
    (bizName, branchLoc, data) => {
      if (!notifPrefs.browserPush || typeof window === 'undefined' || !('Notification' in window)) return;
      if (window.Notification.permission !== 'granted') return;
      try {
        const fin = data?.financial_metrics || {};
        const det = fin.live_deterministic || {};
        const curr = String(fin.local_currency || fin.pricing_matrix?.currency || 'USD').toUpperCase();
        const daily = formatMoney(det.projected_daily_cashflow_local || fin.daily_volume || 0, 'LOCAL', curr, 1, true);
        new window.Notification(`1ntegr Pulse · ${bizName}`, {
          body: `${branchLoc}: Live daily projection ${daily} synced.`,
        });
      } catch {
        // ignore notification errors
      }
    },
    [notifPrefs.browserPush]
  );

  const fetchLiveBusinessTelemetry = useCallback(
    async (biz, branch, isBackgroundRefresh = false) => {
      const targetBranch = branch || biz?.branches?.[0];
      if (!biz || !targetBranch?.location) {
        setViewMode('setup');
        return;
      }

      const scanKey = `${targetBranch.id}:${targetBranch.location}`;
      if (inFlightScanRef.current === scanKey) return;
      inFlightScanRef.current = scanKey;

      if (isBackgroundRefresh) setUpdateStatus('loading');
      else setViewMode('loading');
      setErrorMsg('');
      setErrorCode(null);

      try {
        const token = await getAccessToken();
        const headers = { 'Content-Type': 'application/json' };
        if (token) headers.Authorization = `Bearer ${token}`;

        const res = await fetch(`${API_BASE}/api/v1/intelligence/scan`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ prompt: buildBusinessPrompt(biz, targetBranch) }),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setErrorCode(res.status);
          const detail =
            typeof data?.detail === 'string'
              ? data.detail
              : data?.detail?.message || `1ntegr backend returned HTTP ${res.status}`;
          throw new Error(detail);
        }
        if (data?.status === 'AMBIGUOUS_TARGET') {
          throw new Error(
            data?.message || `Location "${targetBranch.location}" is ambiguous. Edit with a more specific street or city.`
          );
        }

        setBranchScans((prev) => ({ ...prev, [targetBranch.id]: data }));
        const curr = String(
          data?.financial_metrics?.local_currency || data?.financial_metrics?.pricing_matrix?.currency || 'USD'
        ).toUpperCase();
        setCurrencyMode(curr === 'USD' ? 'USD' : 'LOCAL');
        setLastSync(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
        setUnreadAlerts(true);
        setViewMode('dashboard');
        dispatchBrowserNotification(biz.businessName, targetBranch.location, data);

        if (isBackgroundRefresh) {
          setUpdateStatus('success');
          setTimeout(() => setUpdateStatus('idle'), 2400);
        }
      } catch (err) {
        const msg = err?.message || 'Unable to reach 1ntegr live intelligence backend.';
        setErrorMsg(msg);
        if (isBackgroundRefresh) setUpdateStatus('idle');
        else setViewMode('error');
      } finally {
        if (inFlightScanRef.current === scanKey) {
          inFlightScanRef.current = null;
        }
      }
    },
    [dispatchBrowserNotification]
  );

  useEffect(() => {
    if (profile && activeBranch && !scanData && viewMode === 'loading' && !inFlightScanRef.current) {
      fetchLiveBusinessTelemetry(profile, activeBranch, false);
    }
  }, [profile, activeBranch, scanData, viewMode, fetchLiveBusinessTelemetry]);

  const handleSaveProfile = (newProfile) => {
    persistProfile(newProfile);
    const _ord = getPreset(newProfile?.businessMode || newProfile?.businessType || '')?.dashboard?.section_order;
    if (Array.isArray(_ord) && _ord[0]) setActiveNav(_ord[0]);
    const primary = newProfile.branches[0];
    setBranchCompletedActions((prev) => ({ ...prev, [primary.id]: {} }));
    fetchLiveBusinessTelemetry(newProfile, primary, false);
  };

  const handleAddBranch = (newBranch) => {
    const nextProfile = { ...profile, branches: [...branches, newBranch], activeBranchId: newBranch.id };
    persistProfile(nextProfile);
    setAddBranchOpen(false);
    fetchLiveBusinessTelemetry(nextProfile, newBranch, false);
  };

  const handleSwitchBranch = (branch) => {
    if (!profile || branch.id === activeBranchId) return;
    const nextProfile = { ...profile, activeBranchId: branch.id };
    persistProfile(nextProfile);
    const cached = branchScans[branch.id];
    if (cached) {
      const curr = String(cached?.financial_metrics?.local_currency || cached?.financial_metrics?.pricing_matrix?.currency || 'USD').toUpperCase();
      setCurrencyMode(curr === 'USD' ? 'USD' : 'LOCAL');
      setViewMode('dashboard');
    } else {
      fetchLiveBusinessTelemetry(nextProfile, branch, false);
    }
  };

  const handleRemoveBranch = (e, branchId) => {
    e.stopPropagation();
    if (!profile || branches.length <= 1) return;
    const remaining = branches.filter((b) => b.id !== branchId);
    const nextActiveId = activeBranchId === branchId ? remaining[0].id : activeBranchId;
    const nextProfile = { ...profile, branches: remaining, activeBranchId: nextActiveId };
    persistProfile(nextProfile);
    if (activeBranchId === branchId && !branchScans[remaining[0].id]) {
      fetchLiveBusinessTelemetry(nextProfile, remaining[0], false);
    }
  };

  const handleToggleNotifPref = (key) => {
    setNotifPrefs((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try { localStorage.setItem(NOTIF_PREFS_STORAGE_KEY, JSON.stringify(next)); } catch {}
      syncPulseSettingsToServer(null, next);
      return next;
    });
  };

  const handleToggleBrowserPush = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (notifPrefs.browserPush) {
      handleToggleNotifPref('browserPush');
      return;
    }
    try {
      const perm = await window.Notification.requestPermission();
      setBrowserPermission(perm);
      if (perm === 'granted') {
        setNotifPrefs((prev) => {
          const next = { ...prev, browserPush: true };
          try { localStorage.setItem(NOTIF_PREFS_STORAGE_KEY, JSON.stringify(next)); } catch {}
          syncPulseSettingsToServer(null, next);
          return next;
        });
      }
    } catch {}
  };

  // ============================================================================
  // STRICTLY BACKEND-DRIVEN TELEMETRY & HOOKS (MUST STAY ABOVE EARLY RETURNS)
  // ============================================================================
  const telemetry = useMemo(() => {
    const fin = scanData?.financial_metrics || {};
    const liveDet = fin.live_deterministic || {};
    const mlProj = fin.ml_projected || {};
    const pricing = fin.pricing_matrix || {};
    const forex = fin.forex_telemetry || {};
    const floatM = liveDet.treasury_float_metrics || {};
    const planet = scanData?.temporal_context?.planetary_physics || {};
    const tempMob = scanData?.temporal_context?.mobile_device_telemetry || {};
    const rawCrowd = scanData?.physical_funnel?.raw_physical_telemetry || {};
    const gateway = scanData?.digital_gateway || {};
    const empScope = scanData?.structural_ground_truth?.empirical_scope || {};
    const ov = scanData?.city_overview || {};

    const localCurrency = String(fin.local_currency || pricing.currency || 'USD').toUpperCase();
    const effectiveFx = Number(forex.effective_rate ?? forex.street_rate ?? forex.official_spot_rate ?? 1);
    const officialFx = Number(forex.official_spot_rate ?? effectiveFx);
    const fxSpreadPct =
      forex.spread_pct != null
        ? Number(forex.spread_pct)
        : officialFx > 0 && effectiveFx > 0
        ? ((effectiveFx - officialFx) / officialFx) * 100
        : 0;

    const isOpen = liveDet.is_currently_open !== false;
    const hourlyBenchmark = Number(liveDet.verified_velocity_floor_local ?? liveDet.active_trading_hour_benchmark_local ?? 0);
    const hourlyLive = Number(liveDet.live_instantaneous_velocity_local ?? (isOpen ? hourlyBenchmark : 0));
    const dailyCashflow = Number(liveDet.projected_daily_cashflow_local ?? fin.daily_volume ?? 0);
    const activeHrs = Number(empScope.active_operating_hours || 11);

    const next24hHourly = Number(
      mlProj.next_24h_hourly_velocity_local ?? mlProj.predicted_next_24h_hourly_velocity ?? mlProj.next_24h_hourly_velocity ?? hourlyBenchmark
    );
    const proj24hTotal = Number(mlProj.next_24h_cumulative_cashflow_local ?? mlProj.projected_24h_cashflow_local ?? next24hHourly * activeHrs);
    const proj7dTotal = Number(mlProj.seven_day_cumulative_cashflow_local ?? mlProj.cumulative_7d_cashflow_local ?? proj24hTotal * 7);
    const mlR2 = mlProj.r2_score ?? mlProj.model_r2 ?? null;

    const clearingTicket = Number(liveDet.average_stall_ticket_local ?? pricing.price ?? 0);
    const livePriceCoverage = Number(pricing.live_data_coverage_pct ?? 0);
    const verifiedListings = Number(pricing.verified_data_points ?? 0);
    const pppRatio = pricing.world_bank_ppp_price_level_ratio;
    const sectorBreakdown = Array.isArray(pricing.sector_breakdown) ? pricing.sector_breakdown : [];

    const digitalProv = String(floatM.digital_tender_share_provenance || '');
    const isDigitalVerified = Boolean(floatM.is_digital_tender_verified);
    const hasDigitalShare =
      digitalProv !== 'NO_CICO_OR_TENDER_SENSOR' &&
      floatM.digital_tender_share_estimate != null &&
      Number.isFinite(Number(floatM.digital_tender_share_estimate));
    const digitalPct = hasDigitalShare ? Math.round(Math.max(0, Math.min(100, Number(floatM.digital_tender_share_estimate) * 100))) : null;
    const cashPct = digitalPct != null ? Math.max(0, 100 - digitalPct) : null;
    const tenderBadge = !hasDigitalShare
      ? 'NO SENSOR'
      : !isDigitalVerified
      ? (digitalProv.includes('PRIOR') ? 'UNVERIFIED PRIOR' : 'ESTIMATED')
      : null;
    const inTransitFloat = Number(floatM.in_transit_settlement_float_local ?? 0);
    const dsoDays = floatM.days_sales_outstanding_dso;
    const dioDays = floatM.days_inventory_outstanding_dio;

    const cicoNodes = Number(gateway.cico_nodes_count ?? gateway.mapped_cico_nodes ?? 0);
    const switchMs = Number(gateway.switch_latency_ms ?? gateway.sovereign_switch_latency_ms ?? 0);
    const rails = gateway.discovered_local_rails || forex.active_networks_detected || [];

    const liveBuyers = Number(liveDet.active_buyers_live ?? 0);
    const tradingBuyers = Number(liveDet.trading_benchmark_active_buyers ?? liveBuyers);
    const visitorsHr = Number(liveDet.trading_benchmark_hourly_visitors ?? liveDet.hourly_visitors_footfall ?? 0);
    const convPct = Number(liveDet.physical_conversion_rate_pct ?? 0);
    const convertingHr = Number(liveDet.trading_benchmark_hourly_converting_buyers ?? Math.round(visitorsHr * (convPct / 100)));
    const dwellMins = Number(rawCrowd.device_dwell_time_minutes ?? 0);
    const congestionRatio = Number(rawCrowd.live_perimeter_congestion_ratio ?? 1.0);
    const eventPulse = Number(tempMob.live_event_pulse_multiplier ?? 1.0);

    const openHr = empScope.open_hour != null ? Number(empScope.open_hour) : 8;
    const closeHr = empScope.close_hour != null ? Number(empScope.close_hour) : 20;
    const localHr = planet.local_hour != null ? Number(planet.local_hour) : 12;
    const ianaTimezone = planet.iana_timezone || '';
    const tempC = planet.temperature_c;
    const rainMm = Number(planet.precipitation_mm ?? 0);
    const phase = String(liveDet.realtime_market_phase || liveDet.market_operating_state || tempMob.market_operating_state || 'ACTIVE_TRADING').replace(/_/g, ' ');
    const resolvedCity = ov.city_name || tempMob.venue_anchor || activeBranch?.location || profile?.location || '';
    const countryCode = String(ov.country_code || scanData?.structural_ground_truth?.location_meta?.country_code || '').toUpperCase();
    const h3Cell = ov.h3_cell_id || 'H3-LOCKED';
    const verifiedMerchants = Number(empScope.scoped_active_stalls ?? scanData?.structural_ground_truth?.verified_merchants_total ?? 0);

    // Backend 7-Day Trailing Ledger
    const raw7d = Array.isArray(scanData?.historical_metrics?.trailing_7d_chart) ? scanData.historical_metrics.trailing_7d_chart : [];
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const series7d = raw7d.slice(-7).map((r, i) => {
      const rawLbl = String(r.date || r.day || r.label || '');
      let label = rawLbl.slice(0, 3);
      if (/^\d{4}-\d{2}-\d{2}/.test(rawLbl)) {
        const dt = new Date(`${rawLbl.slice(0, 10)}T12:00:00Z`);
        if (!Number.isNaN(dt.getTime())) label = dayNames[dt.getUTCDay()];
      }
      const val = Number(r.daily_cashflow_local ?? r.cashflow_local ?? r.volume ?? (Number(r.hourly_velocity_local || 0) * activeHrs));
      return { label: label || `D${i + 1}`, value: Math.max(0, val), isCurrent: i === raw7d.slice(-7).length - 1 };
    });

    // Backend Observed Hourly Occupancy Histogram
    const hist = tempMob.observed_hourly_histogram || {};
    const histKeys = Object.keys(hist).map(Number).filter((n) => !Number.isNaN(n)).sort((a, b) => a - b);
    const hourlyOccupancy = histKeys.map((h) => {
      const occ = Number(hist[h] || 0);
      return { time: `${String(h).padStart(2, '0')}:00`, hour: h, occupancy: occ, visitors: Math.round(visitorsHr * (occ / 100)) };
    });

    // Backend 24H Projection Curve
    const raw24Curve = mlProj.hourly_24h_curve || mlProj.forecast_curve || [];
    let series24h = [];
    if (Array.isArray(raw24Curve) && raw24Curve.length >= 2) {
      series24h = raw24Curve.slice(0, 12).map((pt, i) => ({
        label: typeof pt === 'object' && pt.hour != null ? `${String(pt.hour).padStart(2, '0')}:00` : `+${i * 2}h`,
        value: Number(typeof pt === 'object' ? (pt.value ?? pt.velocity ?? pt.cashflow ?? next24hHourly) : pt),
        isCurrent: i === 0,
      }));
    } else if (hourlyOccupancy.length >= 2 && next24hHourly > 0) {
      const avgOcc = Math.max(1, hourlyOccupancy.reduce((s, r) => s + r.occupancy, 0) / hourlyOccupancy.length);
      series24h = hourlyOccupancy.map((row) => ({
        label: row.time,
        value: Math.max(0, next24hHourly * (row.occupancy / avgOcc)),
        isCurrent: row.hour === localHr,
      }));
    }

    const peakOccObj =
      hourlyOccupancy.length > 0
        ? hourlyOccupancy.reduce((best, cur) => (cur.occupancy > best.occupancy ? cur : best), hourlyOccupancy[0])
        : { time: `${String(empScope.peak_start_hour ?? 14).padStart(2, '0')}:00`, occupancy: 0, hour: Number(empScope.peak_start_hour ?? 14) };

    const quietOpen = hourlyOccupancy.filter((x) => x.hour >= openHr && x.hour < closeHr && x.occupancy > 0);
    const quietOccObj =
      quietOpen.length > 0
        ? quietOpen.reduce((low, cur) => (cur.occupancy < low.occupancy ? cur : low), quietOpen[0])
        : { time: `${String(openHr).padStart(2, '0')}:00`, occupancy: 0, hour: openHr };

    return {
      localCurrency, effectiveFx, officialFx, fxSpreadPct, isOpen,
      hourlyBenchmark, hourlyLive, dailyCashflow, next24hHourly, proj24hTotal, proj7dTotal, mlR2,
      clearingTicket, livePriceCoverage, verifiedListings, pppRatio, sectorBreakdown,
      digitalPct, cashPct, digitalProv, isDigitalVerified, tenderBadge, inTransitFloat, dsoDays, dioDays, cicoNodes, switchMs, rails,
      liveBuyers, tradingBuyers, visitorsHr, convertingHr, convPct, dwellMins, congestionRatio, eventPulse,
      openHr, closeHr, localHr, ianaTimezone, tempC, rainMm, phase, resolvedCity, countryCode, h3Cell, verifiedMerchants,
      series7d, series24h, hourlyOccupancy, peakOccObj, quietOccObj,
      realityDelta: scanData?.reality_delta || null,
      rawActions: (() => {
        const out = [];
        const ca = scanData?.commercial_actions;
        if (Array.isArray(ca)) {
          out.push(...ca);
        } else if (ca && typeof ca === 'object') {
          const floor = ca.morning_floor_brief_whatsapp;
          if (floor?.price_guard_strip?.recommended_margin_floor_local) {
            out.push({
              id: 'ca-floor',
              title: `Defend margin floor at ${floor.price_guard_strip.recommended_margin_floor_local} on floor pricing`,
              priority: 'HIGH',
              category: 'PRICING',
              impact: 'LIVE FX GUARD',
              rationale: floor.brief_text || floor.summary || 'Derived from live FX spread and verified street clearing prices.',
            });
          }
          const disp = ca.dispatch_route_and_supplier_pack;
          if (disp?.recommended_dispatch_window) {
            out.push({
              id: 'ca-dispatch',
              title: `Schedule supplier dispatch in ${disp.recommended_dispatch_window}`,
              priority: 'HIGH',
              category: 'DISPATCH',
              impact: disp.avoid_window ? `Avoid ${disp.avoid_window}` : 'LIVE ROUTING',
              rationale: disp.rationale || disp.summary || 'Timed to minimize live corridor congestion friction.',
            });
          }
          const geo = ca.geo_ad_window_brief;
          if (geo?.recommended_ad_window_local) {
            out.push({
              id: 'ca-geo',
              title: `Push local promos within ${geo.recommended_radius_meters || 650}m (${geo.recommended_ad_window_local})`,
              priority: 'MEDIUM',
              category: 'DEMAND',
              impact: `${geo.recommended_radius_meters || 650}m radius`,
              rationale: geo.rationale || geo.summary || 'Aligned to live buyer density and peak corridor window.',
            });
          }
          const lease = ca.site_lease_viability_pack;
          if (Array.isArray(lease?.leverage_points) && lease.leverage_points[0]) {
            out.push({
              id: 'ca-lease',
              title: lease.leverage_points[0],
              priority: 'MEDIUM',
              category: 'SITE INTEL',
              impact: 'CORRIDOR LEVERAGE',
              rationale: lease.leverage_points.slice(1).join(' '),
            });
          }
        }
        const cards = Array.isArray(scanData?.dynamic_cards) ? scanData.dynamic_cards : [];
        const playbook = cards.find((c) => c?.card_id === 'strategic_playbook');
        const pbSteps = playbook?.visual_spec?.steps || playbook?.data_breakdown?.steps || [];
        if (Array.isArray(pbSteps)) {
          pbSteps.forEach((st, idx) => {
            if (!st) return;
            const text = typeof st === 'string' ? st : (st.action || st.title || st.directive || '');
            if (!text) return;
            out.push({
              id: `pb-step-${idx}`,
              title: text,
              priority: st.priority === 1 || String(st.priority || '').toUpperCase() === 'HIGH' ? 'HIGH' : 'MEDIUM',
              category: String(st.category || 'PLAYBOOK').toUpperCase(),
              impact: 'LIVE PLAYBOOK',
              rationale: idx === 0 && playbook?.ai_synthesis ? playbook.ai_synthesis : '',
            });
          });
        }
        return out;
      })(),
      macroThesis: scanData?.deep_analysis_ui?.macro_thesis || '',
    };
  }, [scanData, profile, activeBranch]);

  const localTimeStr = useLocationClock(telemetry.ianaTimezone, telemetry.localHr);

  const fmt = useCallback(
    (amountLocal, compact = true) => formatMoney(amountLocal, currencyMode, telemetry.localCurrency, telemetry.effectiveFx, compact),
    [currencyMode, telemetry.localCurrency, telemetry.effectiveFx]
  );

  const liveNotifications = useMemo(() => {
    if (!scanData) return [];
    const list = [];
    const openTime = `${String(telemetry.openHr).padStart(2, '0')}:00 LOCAL`;

    if (notifPrefs.morningPulse) {
      list.push({
        id: 'notif-morning-pulse',
        category: 'MORNING PULSE',
        schedule: openTime,
        accent: true,
        title: `Opening benchmark for ${telemetry.resolvedCity}: ${fmt(telemetry.dailyCashflow)} daily flow`,
        body: `24H ML projection stands at ${fmt(telemetry.proj24hTotal)} (${fmt(telemetry.next24hHourly)}/hr). Current status: ${telemetry.phase}.`,
      });
    }
    if (notifPrefs.peakTime) {
      list.push({
        id: 'notif-peak-time',
        category: 'PEAK TIME ALERT',
        schedule: `PEAK ${telemetry.peakOccObj.time}`,
        accent: true,
        title: `Peak corridor traffic expected at ${telemetry.peakOccObj.time}${telemetry.peakOccObj.occupancy > 0 ? ` (${telemetry.peakOccObj.occupancy}% occupancy)` : ''}`,
        body: `${formatCompact(telemetry.visitorsHr)} hourly visitors converting at ${telemetry.convPct.toFixed(1)}%. Complete restocking during the quieter ${telemetry.quietOccObj.time} window.`,
      });
    }
    if (notifPrefs.streetFx) {
      list.push({
        id: 'notif-street-fx',
        category: 'STREET FX',
        schedule: localTimeStr,
        accent: false,
        title: `Effective rate ${telemetry.effectiveFx.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${telemetry.localCurrency}/USD`,
        body: `Official spot: ${telemetry.officialFx.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${telemetry.localCurrency} (${telemetry.fxSpreadPct >= 0 ? '+' : ''}${telemetry.fxSpreadPct.toFixed(2)}% street spread).`,
      });
    }
    if (notifPrefs.congestion) {
      list.push({
        id: 'notif-congestion',
        category: 'CONGESTION & PULSE',
        schedule: localTimeStr,
        accent: false,
        title: `Perimeter congestion at ${telemetry.congestionRatio.toFixed(2)}x baseline · Event pulse ${telemetry.eventPulse.toFixed(2)}x`,
        body: `${telemetry.dwellMins > 0 ? `Observed dwell time ${Math.round(telemetry.dwellMins)} min` : 'Live mobility locked'}${telemetry.tempC != null ? ` · ${Math.round(telemetry.tempC)}°C, ${telemetry.rainMm.toFixed(1)}mm rain.` : '.'}`,
      });
    }
    if (notifPrefs.clearingDelta) {
      const gap = Number(telemetry.realityDelta?.max_delta_pct ?? telemetry.realityDelta?.max_reality_delta_pct ?? 0);
      list.push({
        id: 'notif-clearing',
        category: 'CLEARING & REALITY DELTA',
        schedule: localTimeStr,
        accent: gap > 0,
        title: `Street basket clearing at ${fmt(telemetry.clearingTicket, false)} (${telemetry.livePriceCoverage}% verified)`,
        body:
          telemetry.realityDelta?.summary ||
          telemetry.realityDelta?.headline ||
          `Grounded across ${telemetry.verifiedListings} verified local listings and ${telemetry.cicoNodes} mapped CICO settlement nodes.`,
      });
    }
    return list;
  }, [scanData, notifPrefs, telemetry, localTimeStr, fmt]);

  const actionItems = useMemo(() => {
    const bizName = profile?.businessName || 'your business';
    const liveActionsFromScan = [];
    const seen = new Set();
    const pushUnique = (item) => {
      const key = String(item.title || '').trim().toLowerCase().slice(0, 72);
      if (!key || seen.has(key)) return;
      seen.add(key);
      liveActionsFromScan.push(item);
    };

    if (telemetry.rawActions.length > 0) {
      telemetry.rawActions.forEach((a, i) => {
        if (typeof a === 'string') {
          pushUnique({ id: `live-str-${i}`, title: a, priority: 'HIGH', tag: 'OPERATIONS', impact: 'LIVE TELEMETRY', desc: '' });
          return;
        }
        pushUnique({
          id: a.id || `live-act-${i}`,
          title: a.title || a.action || a.directive || a.headline || 'Execute corridor directive',
          priority: String(a.priority || a.urgency || 'HIGH').toUpperCase(),
          tag: String(a.category || a.domain || 'CORRIDOR').toUpperCase(),
          impact: a.impact || a.expected_impact || a.metric_target || 'LIVE',
          desc: a.rationale || a.description || '',
        });
      });
    }

    // Dynamic situational directives driven purely by live telemetry thresholds (variable count)
    if (telemetry.isOpen) {
      pushUnique({
        id: 'dyn-peak',
        title: `Staff & stock ${bizName} for the ${telemetry.peakOccObj.time} surge window`,
        priority: telemetry.peakOccObj.occupancy >= 65 ? 'HIGH' : 'MEDIUM',
        tag: 'FOOTFALL',
        impact: `${formatCompact(telemetry.visitorsHr)}/hr live`,
        desc: `Corridor occupancy peaks at ${telemetry.peakOccObj.time}${telemetry.peakOccObj.occupancy > 0 ? ` (${telemetry.peakOccObj.occupancy}%)` : ''}. Pre-position fast-moving stock during ${telemetry.quietOccObj.time}.`,
      });
    } else {
      pushUnique({
        id: 'dyn-preopen',
        title: `Stage inventory & float before ${telemetry.resolvedCity} opens`,
        priority: 'MEDIUM',
        tag: 'PRE-OPEN',
        impact: `${telemetry.peakOccObj.time} peak`,
        desc: `Corridor is currently in ${telemetry.phase || 'off-peak'} hours. Stage stock now ahead of the ${telemetry.peakOccObj.time} surge.`,
      });
    }

    if (Math.abs(telemetry.fxSpreadPct) >= 2.0) {
      pushUnique({
        id: 'dyn-fx',
        title: `Reprice FX-sensitive stock to ${telemetry.effectiveFx.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${telemetry.localCurrency}/USD`,
        priority: Math.abs(telemetry.fxSpreadPct) >= 4.0 ? 'HIGH' : 'MEDIUM',
        tag: 'STREET FX',
        impact: `${telemetry.fxSpreadPct >= 0 ? '+' : ''}${telemetry.fxSpreadPct.toFixed(1)}% spread`,
        desc: `Live parallel spread is widening (${telemetry.livePriceCoverage}% verified coverage across ${telemetry.verifiedListings} listings).`,
      });
    }

    if (telemetry.congestionRatio >= 1.2) {
      pushUnique({
        id: 'dyn-congestion',
        title: `Buffer vendor drops against ${telemetry.congestionRatio.toFixed(2)}x perimeter congestion`,
        priority: telemetry.congestionRatio >= 1.35 ? 'HIGH' : 'MEDIUM',
        tag: 'CONGESTION',
        impact: `${telemetry.dwellMins > 0 ? `${Math.round(telemetry.dwellMins)}m` : 'Live'} dwell`,
        desc: `Heavy perimeter friction slows restocking and delivery turnaround. Protect converting cohorts (${telemetry.convPct.toFixed(1)}% conv).`,
      });
    }

    if (telemetry.rainMm >= 1.0) {
      pushUnique({
        id: 'dyn-weather',
        title: `Shift focus to indoor/delivery fulfillment (${telemetry.rainMm.toFixed(1)}mm rainfall)`,
        priority: telemetry.rainMm >= 3.0 ? 'HIGH' : 'MEDIUM',
        tag: 'WEATHER',
        impact: `${telemetry.rainMm.toFixed(1)}mm rain`,
        desc: `Active precipitation suppresses outdoor walk-ins. Prioritize dispatch, WhatsApp orders, and sheltered pickup.`,
      });
    }

    if (telemetry.switchMs >= 250 || telemetry.cashPct != null) {
      pushUnique({
        id: 'dyn-rails',
        title: `Balance checkout to ${telemetry.cashPct != null ? `${telemetry.cashPct}% cash / ${telemetry.digitalPct}% digital` : 'local settlement rails'}`,
        priority: telemetry.switchMs >= 400 ? 'HIGH' : 'MEDIUM',
        tag: 'SETTLEMENT',
        impact: `${telemetry.cicoNodes} CICO nodes`,
        desc: `Local rail ping is ${telemetry.switchMs > 0 ? `${Math.round(telemetry.switchMs)}ms` : 'live'}. Keep cash float ready around the ${fmt(telemetry.clearingTicket, false)} clearing basket.`,
      });
    }

    return liveActionsFromScan;
  }, [telemetry, profile, fmt]);

  const completedCount = actionItems.filter((a) => Boolean(completedActions[a.id])).length;
  const allActionsDone = actionItems.length > 0 && completedCount === actionItems.length;

  const executionAdvantage = useMemo(() => {
    if (!allActionsDone) return null;
    const perMerchantDaily =
      telemetry.verifiedMerchants > 0 && telemetry.dailyCashflow > 0
        ? telemetry.dailyCashflow / telemetry.verifiedMerchants
        : telemetry.clearingTicket * Math.max(1, telemetry.convertingHr * 0.1);
    return {
      perMerchantDaily,
      conservativeGain: perMerchantDaily * 0.08,
      peakCaptureGain: perMerchantDaily * 0.16,
      fxMarginShield: Math.abs(telemetry.fxSpreadPct),
    };
  }, [allActionsDone, telemetry]);

  const liveSignals = useMemo(() => {
    const t = localTimeStr || 'LIVE';
    return [
      { time: t, tag: 'CASHFLOW', text: `Corridor trading rate locked at ${fmt(telemetry.hourlyLive > 0 ? telemetry.hourlyLive : telemetry.hourlyBenchmark)}/hr (${fmt(telemetry.dailyCashflow)} daily projection).` },
      { time: t, tag: 'FOOTFALL', text: `${formatCompact(telemetry.isOpen ? telemetry.liveBuyers : telemetry.tradingBuyers)} active buyers · ${formatCompact(telemetry.visitorsHr)} hourly visitors (${telemetry.convPct.toFixed(1)}% conv).` },
      { time: t, tag: 'CONGESTION', text: `Perimeter congestion reading ${telemetry.congestionRatio.toFixed(2)}x baseline · event pulse ${telemetry.eventPulse.toFixed(2)}x${telemetry.rainMm > 0 ? ` · ${telemetry.rainMm.toFixed(1)}mm rainfall` : ''}.` },
      { time: t, tag: 'STREET FX', text: `Effective rate ${telemetry.effectiveFx.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${telemetry.localCurrency}/USD (${telemetry.fxSpreadPct >= 0 ? '+' : ''}${telemetry.fxSpreadPct.toFixed(1)}% vs official spot).` },
      { time: t, tag: 'CLEARING', text: `Verified basket clearing at ${fmt(telemetry.clearingTicket, false)} across ${telemetry.verifiedListings} live local listings (${telemetry.livePriceCoverage}% empirical coverage).` },
      { time: t, tag: 'RAILS', text: `${telemetry.cicoNodes} active CICO nodes mapped · switch latency ${telemetry.switchMs > 0 ? `${Math.round(telemetry.switchMs)}ms` : 'nominal'}${telemetry.digitalPct != null ? ` · ${telemetry.digitalPct}% digital share.` : '.'}` },
    ];
  }, [telemetry, localTimeStr, fmt]);

  const scrollToSection = (id) => {
    setActiveNav(id);
    const el = document.getElementById(`biz-sec-${id}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const toggleActionItem = (actionId) => {
    setBranchCompletedActions((prev) => ({
      ...prev,
      [activeBranchId]: {
        ...(prev[activeBranchId] || {}),
        [actionId]: !prev[activeBranchId]?.[actionId],
      },
    }));
  };

  // ============================================================================
  // CONDITIONAL VIEWS: SETUP / LOADING / ERROR
  // ============================================================================
  if (viewMode === 'setup') {
    return (
      <BusinessSetupView
        initialProfile={profile}
        onSubmit={handleSaveProfile}
        onCancel={scanData ? () => setViewMode('dashboard') : null}
      />
    );
  }

  if (viewMode === 'loading') {
    return <DiagnosticTelemetryLoader profile={profile} activeBranch={activeBranch} />;
  }

  if (viewMode === 'error') {
    return (
      <div style={{ flex: 1, minHeight: '100vh', background: '#000000', color: '#ffffff', fontFamily: sans, display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '32px' }}>
        <div style={{ position: 'relative', maxWidth: '540px', width: '100%', background: '#060606', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '12px', padding: '32px' }}>
          <CornerReticles />
          <div style={{ fontFamily: mono, fontSize: '10px', color: '#a1a1aa', letterSpacing: '0.12em', marginBottom: '10px' }}>
            TELEMETRY UPLINK NOTICE
          </div>
          <h2 style={{ fontSize: '20px', fontWeight: '700', color: '#ffffff', margin: '0 0 10px 0', letterSpacing: '-0.02em' }}>
            Live Corridor Feed Unavailable
          </h2>
          <p style={{ fontSize: '13.5px', color: '#a1a1aa', lineHeight: 1.6, margin: '0 0 20px 0' }}>
            {errorMsg}
          </p>
          <div style={{ fontFamily: mono, fontSize: '11px', color: '#71717a', background: '#000000', border: '1px solid rgba(255,255,255,0.07)', borderRadius: '7px', padding: '12px', marginBottom: '22px' }}>
            {errorCode === 402
              ? 'Your current plan scan quota has been reached. Upgrade your plan in Billing to continue live corridor scans.'
              : errorCode === 401
              ? 'Your session expired or requires authentication. Please sign in again to continue.'
              : 'Live telemetry is temporarily unavailable. Please retry in a moment.'}
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              type="button"
              onClick={() => fetchLiveBusinessTelemetry(profile, activeBranch, false)}
              style={{ flex: 1, background: '#ffffff', color: '#000000', border: 'none', borderRadius: '7px', padding: '11px 16px', fontSize: '13px', fontWeight: '700', fontFamily: sans, cursor: 'pointer' }}
            >
              Retry Live Scan
            </button>
            <button
              type="button"
              onClick={() => setViewMode('setup')}
              style={{ background: 'transparent', color: '#ffffff', border: '1px solid rgba(255,255,255,0.2)', borderRadius: '7px', padding: '11px 16px', fontSize: '13px', fontWeight: '600', fontFamily: sans, cursor: 'pointer' }}
            >
              Edit Business
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // VIEW 3: FULL-BLACK REAL-TIME BUSINESS INTELLIGENCE DASHBOARD
  // ============================================================================
  const monogram = (profile?.businessName || 'SG')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  const activeModeId = resolveModeId(profile?.businessMode || profile?.businessType || '');
  const activePreset = getPreset(activeModeId);
  const presetDash = activePreset?.dashboard || {};
  const _baseIds = ['velocity', 'footfall', 'fx', 'actions'];
  const _rawOrd = Array.isArray(presetDash.section_order) ? presetDash.section_order : _baseIds;
  const sectionOrder = [..._rawOrd.filter((x) => _baseIds.includes(x)), ..._baseIds.filter((x) => !_rawOrd.includes(x))];
  const presetNavLabels = presetDash.nav_labels || {};
  const presetSectionTags = presetDash.section_tags || {};
  const presetSectionTitles = presetDash.section_titles || {};
  const sectionCodeMap = Object.fromEntries(sectionOrder.map((id, i) => [id, `0${i + 1}`]));

  const navCards = [
    {
      id: 'velocity',
      code: '01',
      label: 'Cashflow & Clearing',
      val: fmt(telemetry.hourlyLive > 0 ? telemetry.hourlyLive : telemetry.hourlyBenchmark),
      sub: `Daily: ${fmt(telemetry.dailyCashflow)}`,
      icon: Icons.velocity(16),
    },
    {
      id: 'footfall',
      code: '02',
      label: 'Footfall & Congestion',
      val: formatCompact(telemetry.isOpen ? telemetry.liveBuyers : telemetry.tradingBuyers),
      sub: `${telemetry.congestionRatio.toFixed(2)}x congestion · ${telemetry.convPct.toFixed(1)}% conv`,
      icon: Icons.footfall(16),
    },
    {
      id: 'fx',
      code: '03',
      label: 'Street FX & Pricing',
      val:
        telemetry.localCurrency === 'USD'
          ? fmt(telemetry.clearingTicket, false)
          : `${telemetry.effectiveFx.toLocaleString(undefined, { maximumFractionDigits: 1 })} ${telemetry.localCurrency}`,
      sub:
        telemetry.localCurrency === 'USD'
          ? `${telemetry.livePriceCoverage}% verified clearing`
          : `Spread: ${telemetry.fxSpreadPct >= 0 ? '+' : ''}${telemetry.fxSpreadPct.toFixed(1)}% · Tkt ${fmt(telemetry.clearingTicket, false)}`,
      icon: Icons.fx(16),
    },
    {
      id: 'actions',
      code: '04',
      label: 'AI Pointers & Actions',
      val: `${completedCount}/${actionItems.length}`,
      sub: allActionsDone ? 'All moves executed' : `${actionItems.length - completedCount} moves remaining`,
      icon: Icons.playbook(16),
    },
  ].map((card) => ({ ...card, label: presetNavLabels[card.id] || card.label }))
   .sort((a, b) => sectionOrder.indexOf(a.id) - sectionOrder.indexOf(b.id))
   .map((card, i) => ({ ...card, code: `0${i + 1}` }));

  const settlementPie =
    telemetry.cashPct != null && telemetry.digitalPct != null
      ? [
          { name: 'Physical Cash', value: telemetry.cashPct, fill: telemetry.isDigitalVerified ? '#ffffff' : 'rgba(255,255,255,0.42)' },
          { name: 'Digital Rails', value: telemetry.digitalPct, fill: telemetry.isDigitalVerified ? '#10b981' : 'rgba(16,185,129,0.42)' },
        ]
      : [];

  const cashChartData = cashChartRange === '7D' ? telemetry.series7d : telemetry.series24h;

  const maxRealityDelta = Number(
    telemetry.realityDelta?.max_delta_pct ?? telemetry.realityDelta?.max_reality_delta_pct ?? telemetry.realityDelta?.headline_delta_pct ?? 0
  );

  return (
    <div
      className="sigma-mono-scroll"
      style={{
        flex: 1,
        background: '#000000',
        color: '#ffffff',
        padding: '36px 4.5vw 120px 4.5vw',
        overflowY: 'auto',
        fontFamily: sans,
        position: 'relative',
        minHeight: '100vh',
        boxSizing: 'border-box',
      }}
    >
      {/* Subtle Monochrome Dot-Matrix Grid */}
      <div
        style={{
          position: 'fixed',
          inset: 0,
          backgroundImage: 'radial-gradient(rgba(255, 255, 255, 0.05) 1px, transparent 1px)',
          backgroundSize: '28px 28px',
          pointerEvents: 'none',
          zIndex: 0,
        }}
      />

      <AddBranchModal
        isOpen={addBranchOpen}
        defaultProducts={profile?.products}
        onAdd={handleAddBranch}
        onClose={() => setAddBranchOpen(false)}
      />

      <NotificationsDrawer
        isOpen={notifOpen}
        onClose={() => setNotifOpen(false)}
        alerts={[
          ...liveNotifications,
          ...serverPulseNotifications.filter(
            (sn) => !liveNotifications.some((ln) => ln.category === sn.category)
          ),
        ]}
        prefs={notifPrefs}
        onTogglePref={handleToggleNotifPref}
        onToggleBrowserPush={handleToggleBrowserPush}
        onMarkAllRead={async () => {
          setUnreadAlerts(false);
          setServerPulseNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
          try {
            const token = await getAccessToken();
            if (token) {
              await fetch(`${API_BASE}/api/v1/billing/pulse-notifications/read`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${token}` },
              });
            }
          } catch {}
        }}
        branchLabel={activeBranch?.label || telemetry.resolvedCity}
        browserPermission={browserPermission}
      />

      {/* FLOATING REFRESH BUTTON */}
      <div
        onClick={() => updateStatus === 'idle' && fetchLiveBusinessTelemetry(profile, activeBranch, true)}
        className="biz-floating-dock"
        style={{
          position: 'fixed', bottom: '28px', left: '50%', transform: 'translateX(-50%)', zIndex: 100,
          background: updateStatus === 'success' ? '#07140f' : 'rgba(8, 10, 9, 0.92)',
          backdropFilter: 'blur(18px)',
          border: updateStatus === 'success' ? '1px solid rgba(16, 185, 129, 0.65)' : '1px solid rgba(255, 255, 255, 0.16)',
          padding: '11px 22px', borderRadius: '100px', display: 'inline-flex', alignItems: 'center', gap: '10px',
          boxShadow: '0 20px 50px rgba(0,0,0,0.85)', cursor: updateStatus === 'idle' ? 'pointer' : 'default',
          transition: 'all 0.25s ease',
        }}
      >
        <span className={updateStatus === 'loading' ? 'spin-anim' : ''} style={{ display: 'flex', color: '#10b981' }}>
          {Icons.refresh(14)}
        </span>
        <span style={{ fontSize: '12.5px', fontWeight: '600', color: '#ffffff', letterSpacing: '-0.01em' }}>
          {updateStatus === 'loading' ? 'Refreshing...' : updateStatus === 'success' ? 'Refreshed' : 'Refresh'}
        </span>
        <span style={{ fontFamily: mono, fontSize: '10px', color: '#71717a', borderLeft: '1px solid rgba(255,255,255,0.14)', paddingLeft: '10px' }}>
          {lastSync || 'LIVE'}
        </span>
      </div>

      <div style={{ position: 'relative', zIndex: 1, maxWidth: '1380px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '32px' }}>
        {/* ================================================================
            EXECUTIVE BUSINESS HEADER (DYNAMIC PROFILE + LOCAL TIME + FX TOGGLE)
           ================================================================ */}
        <header
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            flexWrap: 'wrap',
            gap: '20px',
            paddingBottom: '24px',
            borderBottom: '1px solid rgba(255,255,255,0.08)',
            animation: 'fadeIn 0.45s ease-out backwards',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '18px' }}>
            <div
              style={{
                width: '54px',
                height: '54px',
                borderRadius: '11px',
                background: '#080b0a',
                border: '1px solid rgba(255,255,255,0.16)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: mono,
                fontSize: '18px',
                fontWeight: '700',
                color: '#ffffff',
                letterSpacing: '0.04em',
                position: 'relative',
                flexShrink: 0,
              }}
            >
              {monogram}
              <span
                style={{
                  position: 'absolute',
                  bottom: '-3px',
                  right: '-3px',
                  width: '10px',
                  height: '10px',
                  borderRadius: '50%',
                  background: telemetry.isOpen ? '#10b981' : '#71717a',
                  border: '2px solid #000000',
                }}
              />
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '6px' }}>
                <span style={{ fontFamily: mono, fontSize: '10px', color: '#10b981', letterSpacing: '0.1em', fontWeight: '700', textTransform: 'uppercase' }}>
                  {activeModeId !== 'general' ? activePreset.label : profile?.businessType}
                </span>
                <span style={{ color: '#27272a' }}>|</span>
                <span style={{ fontFamily: mono, fontSize: '10px', color: '#71717a', letterSpacing: '0.06em' }}>
                  {telemetry.h3Cell}
                </span>
              </div>
              <h1 style={{ fontSize: 'clamp(24px, 2.8vw, 32px)', fontWeight: '700', color: '#ffffff', letterSpacing: '-0.035em', margin: 0, lineHeight: 1.08 }}>
                {profile?.businessName}
              </h1>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', marginTop: '7px' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12.5px', color: '#a1a1aa' }}>
                  {Icons.pin(13)}
                  {telemetry.resolvedCity}
                  {telemetry.countryCode ? `, ${telemetry.countryCode}` : ''}
                </span>
                {(activeBranch?.products || profile?.products) && (
                  <>
                    <span style={{ color: '#27272a' }}>·</span>
                    <span style={{ fontSize: '12px', color: '#71717a' }}>{activeBranch?.products || profile?.products}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Right Controls: Local Time + LIVE + Currency Toggle + Edit Business */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                background: '#080a09',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '7px',
                padding: '7px 11px',
                fontFamily: mono,
                fontSize: '11px',
                color: '#ffffff',
                fontWeight: '600',
              }}
            >
              {Icons.clock(12)}
              <span>{localTimeStr}</span>
              <span style={{ color: '#71717a', fontSize: '9.5px' }}>LOCAL</span>
            </div>

            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                background: telemetry.isOpen ? 'rgba(2, 44, 22, 0.55)' : '#0a0a0a',
                border: telemetry.isOpen ? '1px solid rgba(16, 185, 129, 0.4)' : '1px solid rgba(255,255,255,0.1)',
                borderRadius: '7px',
                padding: '7px 11px',
                fontFamily: mono,
                fontSize: '10px',
                fontWeight: '700',
                color: telemetry.isOpen ? '#10b981' : '#a1a1aa',
                letterSpacing: '0.07em',
              }}
            >
              <span
                style={{
                  width: '6px',
                  height: '6px',
                  borderRadius: '50%',
                  background: telemetry.isOpen ? '#10b981' : '#71717a',
                  animation: telemetry.isOpen ? 'pulseLive 1.8s infinite' : 'none',
                }}
              />
              {telemetry.isOpen ? 'LIVE' : telemetry.phase.slice(0, 14)}
            </div>

            <button
              type="button"
              onClick={() => {
                if (telemetry.localCurrency !== 'USD') {
                  setCurrencyMode((m) => (m === 'USD' ? 'LOCAL' : 'USD'));
                }
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                background: '#080a09',
                border: '1px solid rgba(255,255,255,0.14)',
                borderRadius: '7px',
                padding: '7px 11px',
                color: '#ffffff',
                fontFamily: mono,
                fontSize: '10.5px',
                fontWeight: '700',
                cursor: telemetry.localCurrency !== 'USD' ? 'pointer' : 'default',
              }}
            >
              {Icons.fx(12)}
              <span>{currencyMode === 'USD' ? 'USD' : telemetry.localCurrency}</span>
              {telemetry.localCurrency !== 'USD' && (
                <span style={{ color: '#52525b', fontSize: '9px' }}>
                  /{currencyMode === 'USD' ? telemetry.localCurrency : 'USD'}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setNotifOpen(true);
                setUnreadAlerts(false);
              }}
              className="biz-outline-btn"
              title="Morning Pulse, Peak Time & Live Notifications"
              style={{
                position: 'relative',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                background: '#080a09',
                border: unreadAlerts && liveNotifications.length > 0 ? '1px solid rgba(16, 185, 129, 0.45)' : '1px solid rgba(255,255,255,0.14)',
                borderRadius: '7px',
                padding: '7px 11px',
                color: '#ffffff',
                fontFamily: mono,
                fontSize: '10.5px',
                fontWeight: '700',
                cursor: 'pointer',
                transition: 'all 0.18s ease',
              }}
            >
              {Icons.bell(13)}
              <span>ALERTS</span>
              {liveNotifications.length > 0 && (
                <span
                  style={{
                    background: unreadAlerts ? '#10b981' : 'rgba(255,255,255,0.12)',
                    color: unreadAlerts ? '#000000' : '#d4d4d8',
                    borderRadius: '4px',
                    padding: '1px 5px',
                    fontSize: '9px',
                    fontWeight: '700',
                  }}
                >
                  {liveNotifications.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setViewMode('setup')}
              className="biz-outline-btn"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                background: '#080a09',
                border: '1px solid rgba(255,255,255,0.14)',
                borderRadius: '7px',
                padding: '7px 12px',
                color: '#e4e4e7',
                fontFamily: sans,
                fontSize: '12px',
                fontWeight: '600',
                cursor: 'pointer',
                transition: 'all 0.18s ease',
              }}
            >
              {Icons.edit(12)}
              Edit Business
            </button>
          </div>
        </header>

        {/* MULTI-LOCATION / BRANCHES SWITCHER + ADD LOCATION */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginTop: '-12px' }}>
          <span style={{ fontFamily: mono, fontSize: '9.5px', color: '#71717a', letterSpacing: '0.1em', fontWeight: '700', marginRight: '4px' }}>
            LOCATIONS ({branches.length})
          </span>

          {branches.map((br) => {
            const isAct = br.id === activeBranchId;
            return (
              <div
                key={br.id}
                onClick={() => handleSwitchBranch(br)}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: '7px', padding: '5px 11px', borderRadius: '6px',
                  cursor: 'pointer', background: isAct ? '#ffffff' : '#090909', color: isAct ? '#000000' : '#a1a1aa',
                  border: isAct ? '1px solid #ffffff' : '1px solid rgba(255,255,255,0.1)',
                  fontSize: '11.5px', fontWeight: isAct ? '700' : '500', transition: 'all 0.18s ease',
                }}
              >
                <span style={{ width: '5px', height: '5px', borderRadius: '50%', background: isAct ? '#000000' : '#10b981' }} />
                <span>{br.label}</span>
                <span style={{ fontFamily: mono, fontSize: '9.5px', opacity: isAct ? 0.65 : 0.6 }}>
                  · {br.location.split(',')[0]}
                </span>
                {branches.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => handleRemoveBranch(e, br.id)}
                    title="Remove branch"
                    style={{ background: 'transparent', border: 'none', color: isAct ? '#3f3f46' : '#71717a', padding: '0 2px', marginLeft: '2px', fontSize: '12px', lineHeight: 1, cursor: 'pointer' }}
                  >
                    ×
                  </button>
                )}
              </div>
            );
          })}

          <button
            type="button"
            onClick={() => setAddBranchOpen(true)}
            className="biz-outline-btn"
            style={{
              display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '5px 11px', borderRadius: '6px',
              background: 'transparent', color: '#e4e4e7', border: '1px dashed rgba(255,255,255,0.24)',
              fontFamily: mono, fontSize: '10px', fontWeight: '700', letterSpacing: '0.05em', cursor: 'pointer', transition: 'all 0.18s ease',
            }}
          >
            {Icons.plus(11)}
            ADD LOCATION
          </button>
        </div>

        {/* EXECUTIVE DAILY BRIEFING STRIP */}
        <div
          style={{
            position: 'relative',
            background: '#060807',
            border: '1px solid rgba(255,255,255,0.09)',
            borderRadius: '10px',
            padding: '20px 24px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '24px',
            flexWrap: 'wrap',
          }}
        >
          <CornerReticles color="rgba(16, 185, 129, 0.45)" size={7} />
          <div style={{ flex: 1, minWidth: '280px' }}>
            <div style={{ fontFamily: mono, fontSize: '10px', color: '#10b981', letterSpacing: '0.1em', fontWeight: '700', marginBottom: '6px' }}>
              DAILY GROUND-TRUTH BRIEFING // {telemetry.resolvedCity.toUpperCase()}
            </div>
            <div style={{ fontSize: '14.5px', color: '#e4e4e7', lineHeight: 1.6 }}>
              {telemetry.macroThesis ||
                `${telemetry.resolvedCity} is currently registering ${fmt(telemetry.hourlyLive > 0 ? telemetry.hourlyLive : telemetry.hourlyBenchmark)}/hr in commercial velocity (${fmt(telemetry.dailyCashflow)} daily) with ${formatCompact(telemetry.visitorsHr)} hourly visitors, ${telemetry.congestionRatio.toFixed(2)}x perimeter congestion, and an effective street FX rate of ${telemetry.effectiveFx.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${telemetry.localCurrency}/USD.`}
            </div>
          </div>
          {(activeBranch?.dailyTarget || profile?.dailyTarget) && (
            <div style={{ background: '#000000', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '8px', padding: '12px 16px', flexShrink: 0 }}>
              <div style={{ fontFamily: mono, fontSize: '9px', color: '#71717a', letterSpacing: '0.08em' }}>YOUR DAILY TARGET</div>
              <div style={{ fontFamily: mono, fontSize: '16px', fontWeight: '700', color: '#ffffff', marginTop: '3px' }}>{activeBranch?.dailyTarget || profile?.dailyTarget}</div>
            </div>
          )}
        </div>

        {/* STICKY 4-CARD NAVIGATION RIBBON */}
        <div className="biz-grid-4" style={{ gap: '14px', position: 'sticky', top: '14px', zIndex: 30 }}>
          {navCards.map((card) => {
            const isAct = activeNav === card.id;
            return (
              <div
                key={card.id}
                onClick={() => scrollToSection(card.id)}
                className="biz-nav-card"
                style={{
                  background: isAct ? 'rgba(10, 14, 12, 0.94)' : 'rgba(6, 6, 6, 0.90)',
                  backdropFilter: 'blur(20px)',
                  border: isAct ? '1px solid rgba(16, 185, 129, 0.45)' : '1px solid rgba(255,255,255,0.08)',
                  borderRadius: '10px',
                  padding: '18px 20px',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                  transition: 'all 0.2s ease',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontFamily: mono, fontSize: '9.5px', fontWeight: '700', color: isAct ? '#10b981' : '#71717a', letterSpacing: '0.09em', textTransform: 'uppercase' }}>
                    {card.code} // {card.label}
                  </span>
                  <span style={{ color: isAct ? '#ffffff' : '#71717a', display: 'flex' }}>{card.icon}</span>
                </div>
                <div style={{ fontFamily: mono, fontSize: '24px', fontWeight: '700', color: '#ffffff', letterSpacing: '-0.04em', fontVariantNumeric: 'tabular-nums', lineHeight: 1.05 }}>
                  {card.val}
                </div>
                <div style={{ fontFamily: mono, fontSize: '10px', color: '#a1a1aa' }}>{card.sub}</div>
              </div>
            );
          })}
        </div>

        {/* ================================================================
            SECTION 01: CASH VELOCITY, 7D LEDGER & SETTLEMENT RAILS
           ================================================================ */}
        {(() => {
          const sectionNodes = {
            velocity: (
              <section key="velocity" id="biz-sec-velocity" style={{ scrollMarginTop: '140px' }}>
                <div style={{ marginBottom: '18px' }}>
                  <div style={{ fontFamily: mono, fontSize: '10px', color: '#10b981', letterSpacing: '0.12em', fontWeight: '700', marginBottom: '6px' }}>
                    {sectionCodeMap.velocity} // {presetSectionTags.velocity || 'CASHFLOW & SETTLEMENT VELOCITY'}
                  </div>
                  <h2 style={{ fontSize: '24px', fontWeight: '700', color: '#ffffff', letterSpacing: '-0.03em', margin: '0 0 4px 0' }}>
                    {formatPresetTitle(presetSectionTitles.velocity || 'Live Money Moving Around {businessName}', profile?.businessName)}
                  </h2>
                  <p style={{ fontSize: '13.5px', color: '#a1a1aa', margin: 0 }}>
                    Real-time hourly velocity, trailing 7-day corridor ledger, 24-hour predictive cashflow, and local settlement mix.
                  </p>
                </div>

                <div className="biz-grid-split" style={{ gap: '16px' }}>
                  {/* Cashflow 7D / 24H Chart */}
                  <div style={{ position: 'relative', background: '#060606', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '12px', padding: '26px' }}>
                    <CornerReticles />
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '14px', flexWrap: 'wrap', marginBottom: '20px' }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13.5px', fontWeight: '600', color: '#ffffff' }}>
                          {Icons.velocity(14)}
                          {cashChartRange === '7D' ? 'Trailing 7-Day Cashflow Ledger' : '24-Hour Predictive Cashflow Curve'}
                        </div>
                        <div style={{ fontSize: '12px', color: '#71717a', marginTop: '3px' }}>
                          {cashChartRange === '7D'
                            ? `Observed daily clearing volume across ${telemetry.resolvedCity}`
                            : `ML Ridge 24H projection (${fmt(telemetry.proj24hTotal)} total · ${fmt(telemetry.proj7dTotal)} 7d horizon)`}
                        </div>
                      </div>
                      <SegmentToggle
                        active={cashChartRange}
                        onChange={setCashChartRange}
                        options={[
                          { id: '7D', label: '7D LEDGER' },
                          { id: '24H', label: '24H PROJ' },
                        ]}
                      />
                    </div>

                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '16px', flexWrap: 'wrap', marginBottom: '22px' }}>
                      <div style={{ fontFamily: mono, fontSize: '34px', fontWeight: '700', color: '#ffffff', letterSpacing: '-0.04em', fontVariantNumeric: 'tabular-nums' }}>
                        {cashChartRange === '7D' ? fmt(telemetry.dailyCashflow) : fmt(telemetry.proj24hTotal)}
                      </div>
                      <span style={{ fontFamily: mono, fontSize: '11px', color: (cashChartRange === '7D' ? telemetry.dailyCashflow > 0 : telemetry.proj24hTotal > 0) ? '#10b981' : '#71717a', fontWeight: '600' }}>
                        {cashChartRange === '7D'
                          ? `${fmt(telemetry.hourlyBenchmark)}/hr active benchmark`
                          : `${fmt(telemetry.next24hHourly)}/hr projected${telemetry.mlR2 != null ? ` · R² ${Number(telemetry.mlR2).toFixed(2)}` : ''}`}
                      </span>
                    </div>

                    <div style={{ height: '200px', width: '100%' }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={cashChartData}>
                          <CartesianGrid strokeDasharray="2 4" vertical={false} stroke="rgba(255,255,255,0.05)" />
                          <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: '#71717a', fontSize: 10.5, fontFamily: mono }} dy={8} />
                          <YAxis hide />
                          <RechartsTooltip
                            cursor={{ fill: 'rgba(255,255,255,0.03)' }}
                            content={<ChartTooltip valueFormatter={(v) => fmt(v)} />}
                          />
                          <Bar dataKey="value" name={cashChartRange === '7D' ? 'Daily Volume' : 'Hourly Rate'} radius={[5, 5, 2, 2]}>
                            {cashChartData.map((entry, idx) => {
                              const hasVol = cashChartData.some((x) => Number(x.value) > 0);
                              return (
                                <Cell
                                  key={idx}
                                  fill={
                                    !hasVol
                                      ? 'rgba(255,255,255,0.10)'
                                      : entry.isCurrent
                                      ? '#10b981'
                                      : idx === cashChartData.length - 1
                                      ? '#ffffff'
                                      : 'rgba(255,255,255,0.16)'
                                  }
                                />
                              );
                            })}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Settlement Split & CICO Infrastructure */}
                  <div style={{ background: '#060606', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '12px', padding: '26px', display: 'flex', flexDirection: 'column' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13.5px', fontWeight: '600', color: '#ffffff' }}>
                        {Icons.clearing(14)}
                        How Customers Clear Payments
                      </div>
                      {telemetry.tenderBadge && (
                        <span
                          style={{
                            fontFamily: mono,
                            fontSize: '8.5px',
                            fontWeight: '700',
                            letterSpacing: '0.04em',
                            color: telemetry.cashPct != null ? '#f59e0b' : '#71717a',
                            background: telemetry.cashPct != null ? 'rgba(245,158,11,0.10)' : 'rgba(255,255,255,0.04)',
                            border: telemetry.cashPct != null ? '1px solid rgba(245,158,11,0.35)' : '1px solid rgba(255,255,255,0.10)',
                            borderRadius: '4px',
                            padding: '2px 6px',
                          }}
                        >
                          {telemetry.tenderBadge}
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: '12px', color: '#71717a', marginTop: '3px' }}>
                      Avg basket {fmt(telemetry.clearingTicket, false)} · {telemetry.cicoNodes} nearby CICO nodes
                    </div>

                    <div style={{ position: 'relative', width: '100%', height: '175px', margin: '18px 0' }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={settlementPie} innerRadius={56} outerRadius={76} paddingAngle={4} dataKey="value" stroke="none">
                            {settlementPie.map((entry, i) => (
                              <Cell key={i} fill={entry.fill} />
                            ))}
                          </Pie>
                          <RechartsTooltip content={<ChartTooltip valueFormatter={(v) => `${v}%`} />} />
                        </PieChart>
                      </ResponsiveContainer>
                      <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', textAlign: 'center' }}>
                        <div style={{ fontFamily: mono, fontSize: '9px', color: '#71717a', letterSpacing: '0.08em' }}>SPLIT</div>
                        <div style={{ fontFamily: mono, fontSize: '16px', fontWeight: '700', color: telemetry.cashPct != null ? (telemetry.isDigitalVerified ? '#ffffff' : '#d4d4d8') : '#71717a' }}>
                          {telemetry.cashPct != null && telemetry.digitalPct != null ? `${telemetry.cashPct}/${telemetry.digitalPct}` : 'N/A'}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: 'auto' }}>
                      <div style={{ background: '#0a0a0a', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '7px', padding: '10px 12px' }}>
                        <div style={{ fontFamily: mono, fontSize: '8.5px', color: '#71717a' }}>SWITCH LATENCY</div>
                        <div style={{ fontFamily: mono, fontSize: '13px', fontWeight: '700', color: '#ffffff', marginTop: '3px' }}>
                          {telemetry.switchMs > 0 ? `${Math.round(telemetry.switchMs)}ms` : 'NOMINAL'}
                        </div>
                      </div>
                      <div style={{ background: '#0a0a0a', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '7px', padding: '10px 12px' }}>
                        <div style={{ fontFamily: mono, fontSize: '8.5px', color: '#71717a' }}>IN-TRANSIT FLOAT</div>
                        <div style={{ fontFamily: mono, fontSize: '13px', fontWeight: '700', color: '#10b981', marginTop: '3px' }}>
                          {fmt(telemetry.inTransitFloat)}
                        </div>
                      </div>
                    </div>

                    {telemetry.rails.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '12px' }}>
                        {telemetry.rails.slice(0, 4).map((rail, i) => (
                          <span
                            key={i}
                            style={{
                              fontFamily: mono,
                              fontSize: '9.5px',
                              color: '#a1a1aa',
                              background: '#000000',
                              border: '1px solid rgba(255,255,255,0.1)',
                              borderRadius: '4px',
                              padding: '3px 7px',
                            }}
                          >
                            {rail}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <SectionAISynthesis
                  sectionTag="01 / CASHFLOW"
                  interpretation={`Your surrounding corridor in ${telemetry.resolvedCity} is clearing ${fmt(telemetry.dailyCashflow)} per trading day (${fmt(telemetry.hourlyBenchmark)}/hr active benchmark)${telemetry.cashPct != null ? `, with ${telemetry.cashPct}% settling in physical cash and ${telemetry.digitalPct}% via digital rails${telemetry.tenderBadge ? ` (${telemetry.tenderBadge.toLowerCase()})` : ''}` : ''} across ${telemetry.cicoNodes} mapped CICO touchpoints.`}
                  pointer={`Prepare daily till liquidity and instant-transfer confirmation around an average basket of ${fmt(telemetry.clearingTicket, false)}. Next-24h ML projection expects ${fmt(telemetry.proj24hTotal)} across active trading hours — align inventory restock before opening ramp.`}
                />
              </section>
            ),
            footfall: (
              <section key="footfall" id="biz-sec-footfall" style={{ scrollMarginTop: '140px' }}>
                <div style={{ marginBottom: '18px' }}>
                  <div style={{ fontFamily: mono, fontSize: '10px', color: '#10b981', letterSpacing: '0.12em', fontWeight: '700', marginBottom: '6px' }}>
                    {sectionCodeMap.footfall} // {presetSectionTags.footfall || 'FOOTFALL, DWELL & LIVE CONGESTION'}
                  </div>
                  <h2 style={{ fontSize: '24px', fontWeight: '700', color: '#ffffff', letterSpacing: '-0.03em', margin: '0 0 4px 0' }}>
                    {formatPresetTitle(presetSectionTitles.footfall || 'Who Is on the Ground & When Traffic Peaks', profile?.businessName)}
                  </h2>
                  <p style={{ fontSize: '13.5px', color: '#a1a1aa', margin: 0 }}>
                    Observed hourly occupancy curve, active buyers vs. passersby, dwell kinematics, and live perimeter congestion.
                  </p>
                </div>

                <div className="biz-grid-split" style={{ gap: '16px' }}>
                  {/* Hourly Footfall & Occupancy Area Chart */}
                  <div style={{ background: '#060606', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '12px', padding: '26px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', flexWrap: 'wrap', marginBottom: '20px' }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13.5px', fontWeight: '600', color: '#ffffff' }}>
                          {Icons.footfall(14)}
                          Hourly Occupancy &amp; Footfall Curve
                        </div>
                        <div style={{ fontSize: '12px', color: '#71717a', marginTop: '3px' }}>
                          Trading window {String(telemetry.openHr).padStart(2, '0')}:00–{String(telemetry.closeHr).padStart(2, '0')}:00 · Peak at {telemetry.peakOccObj.time} ({telemetry.peakOccObj.occupancy}%)
                        </div>
                      </div>
                      <span style={{ fontFamily: mono, fontSize: '10px', color: '#10b981', background: 'rgba(2,44,22,0.5)', border: '1px solid rgba(16,185,129,0.35)', padding: '4px 9px', borderRadius: '5px', fontWeight: '700' }}>
                        NOW {localTimeStr}
                      </span>
                    </div>

                    <div style={{ height: '215px', width: '100%' }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={telemetry.hourlyOccupancy} margin={{ top: 8, right: 4, left: -24, bottom: 0 }}>
                          <defs>
                            <linearGradient id="bizOccGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#10b981" stopOpacity={0.32} />
                              <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="2 4" vertical={false} stroke="rgba(255,255,255,0.05)" />
                          <XAxis dataKey="time" axisLine={false} tickLine={false} tick={{ fill: '#71717a', fontSize: 10, fontFamily: mono }} dy={8} />
                          <YAxis axisLine={false} tickLine={false} tick={{ fill: '#71717a', fontSize: 10, fontFamily: mono }} />
                          <RechartsTooltip content={<ChartTooltip valueFormatter={(v, name) => (name === 'Occupancy' ? `${v}%` : formatCompact(v))} />} />
                          <Area type="monotone" dataKey="occupancy" name="Occupancy" stroke="#10b981" strokeWidth={2} fill="url(#bizOccGrad)" activeDot={{ r: 4, fill: '#ffffff', stroke: '#10b981', strokeWidth: 2 }} />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Live Congestion & Physical Kinematics Matrix */}
                  <div style={{ background: '#060606', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '12px', padding: '26px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13.5px', fontWeight: '600', color: '#ffffff' }}>
                        {Icons.congestion(14)}
                        Live Congestion &amp; Kinematics
                      </div>
                      <span style={{ fontFamily: mono, fontSize: '10px', color: '#a1a1aa' }}>
                        {telemetry.congestionRatio > 1.25 ? 'HEAVY' : telemetry.congestionRatio > 1.05 ? 'ELEVATED' : 'FLUID'}
                      </span>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', flex: 1 }}>
                      {[
                        { k: 'HOURLY VISITORS', v: formatCompact(telemetry.visitorsHr), sub: `${formatCompact(telemetry.convertingHr)} buying/hr` },
                        { k: 'CONGESTION RATIO', v: `${telemetry.congestionRatio.toFixed(2)}x`, sub: 'Perimeter road/foot load' },
                        { k: 'AVG DWELL TIME', v: telemetry.dwellMins > 0 ? `${Math.round(telemetry.dwellMins)} min` : '—', sub: `${telemetry.convPct.toFixed(1)}% buyer conv` },
                        { k: 'EVENT PULSE', v: `${telemetry.eventPulse.toFixed(2)}x`, sub: telemetry.tempC != null ? `${Math.round(telemetry.tempC)}°C · ${telemetry.rainMm.toFixed(1)}mm` : 'Atmospheric verified' },
                      ].map((cell) => (
                        <div key={cell.k} style={{ background: '#0a0a0a', border: '1px solid rgba(255,255,255,0.07)', borderRadius: '8px', padding: '14px' }}>
                          <div style={{ fontFamily: mono, fontSize: '8.5px', color: '#71717a', letterSpacing: '0.07em' }}>{cell.k}</div>
                          <div style={{ fontFamily: mono, fontSize: '20px', fontWeight: '700', color: '#ffffff', margin: '6px 0 3px', fontVariantNumeric: 'tabular-nums' }}>
                            {cell.v}
                          </div>
                          <div style={{ fontSize: '11px', color: '#a1a1aa' }}>{cell.sub}</div>
                        </div>
                      ))}
                    </div>

                    <div style={{ background: '#000000', border: '1px solid rgba(255,255,255,0.07)', borderRadius: '7px', padding: '10px 12px', display: 'flex', justifyContent: 'space-between', fontFamily: mono, fontSize: '10px', color: '#a1a1aa' }}>
                      <span>PEAK SURGE: <strong style={{ color: '#ffffff' }}>{telemetry.peakOccObj.time}</strong></span>
                      <span>QUIET DROP: <strong style={{ color: '#10b981' }}>{telemetry.quietOccObj.time}</strong></span>
                    </div>
                  </div>
                </div>

                <SectionAISynthesis
                  sectionTag="02 / FOOTFALL & CONGESTION"
                  interpretation={`${formatCompact(telemetry.visitorsHr)} people move through your trading corridor each active hour, converting at ${telemetry.convPct.toFixed(1)}% with an average dwell time of ${telemetry.dwellMins > 0 ? `${Math.round(telemetry.dwellMins)} minutes` : 'verified ground duration'}. Perimeter congestion is ${telemetry.congestionRatio.toFixed(2)}x normal with an event-pulse multiplier of ${telemetry.eventPulse.toFixed(2)}x.`}
                  pointer={`Schedule supplier deliveries and heavy restocking at ${telemetry.quietOccObj.time} when occupancy dips to ${telemetry.quietOccObj.occupancy}%, and maximize front-of-house staffing 30 minutes prior to the ${telemetry.peakOccObj.time} peak (${telemetry.peakOccObj.occupancy}% crowd density).`}
                />
              </section>
            ),
            fx: (
              <section key="fx" id="biz-sec-fx" style={{ scrollMarginTop: '140px' }}>
                <div style={{ marginBottom: '18px' }}>
                  <div style={{ fontFamily: mono, fontSize: '10px', color: '#10b981', letterSpacing: '0.12em', fontWeight: '700', marginBottom: '6px' }}>
                    {sectionCodeMap.fx} // {presetSectionTags.fx || 'STREET FX, CLEARING PRICES & REALITY DELTA'}
                  </div>
                  <h2 style={{ fontSize: '24px', fontWeight: '700', color: '#ffffff', letterSpacing: '-0.03em', margin: '0 0 4px 0' }}>
                    {formatPresetTitle(presetSectionTitles.fx || 'Live Pricing Power & FX Reality on the Street', profile?.businessName)}
                  </h2>
                  <p style={{ fontSize: '13.5px', color: '#a1a1aa', margin: 0 }}>
                    Real-time effective street exchange rate, verified merchant clearing prices, and divergence from stale assumptions.
                  </p>
                </div>

                <div className="biz-grid-3" style={{ gap: '16px' }}>
                  {/* Street FX Monitor */}
                  <div style={{ background: '#060606', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '12px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13.5px', fontWeight: '600', color: '#ffffff' }}>
                      {Icons.fx(14)}
                      Live Street FX Monitor
                    </div>

                    <div>
                      <div style={{ fontFamily: mono, fontSize: '9px', color: '#71717a', letterSpacing: '0.08em' }}>
                        EFFECTIVE RATE ({telemetry.localCurrency} / USD)
                      </div>
                      <div style={{ fontFamily: mono, fontSize: '28px', fontWeight: '700', color: '#ffffff', letterSpacing: '-0.03em', marginTop: '4px', fontVariantNumeric: 'tabular-nums' }}>
                        {telemetry.effectiveFx.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                        <span style={{ fontSize: '12px', color: '#71717a', marginLeft: '6px' }}>{telemetry.localCurrency}</span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '14px', marginTop: 'auto' }}>
                      {[
                        { k: 'Official Spot', v: `${telemetry.officialFx.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${telemetry.localCurrency}` },
                        { k: 'Street / Official Spread', v: `${telemetry.fxSpreadPct >= 0 ? '+' : ''}${telemetry.fxSpreadPct.toFixed(2)}%`, accent: true },
                        { k: 'World Bank PPP Ratio', v: telemetry.pppRatio != null ? Number(telemetry.pppRatio).toFixed(2) : 'LIVE' },
                        { k: 'Inventory Runway (DIO)', v: telemetry.dioDays != null ? `${telemetry.dioDays} days` : '—' },
                      ].map((row) => (
                        <div key={row.k} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                          <span style={{ color: '#71717a' }}>{row.k}</span>
                          <span style={{ fontFamily: mono, fontWeight: '600', color: row.accent ? '#10b981' : '#e4e4e7' }}>{row.v}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Live Clearing Price Matrix */}
                  <div style={{ background: '#060606', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '12px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13.5px', fontWeight: '600', color: '#ffffff' }}>
                        {Icons.clearing(14)}
                        Live Street Clearing
                      </div>
                      <span style={{ fontFamily: mono, fontSize: '9.5px', color: '#10b981', fontWeight: '700' }}>
                        {telemetry.livePriceCoverage}% LIVE
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '10px' }}>
                      <span style={{ fontFamily: mono, fontSize: '26px', fontWeight: '700', color: '#ffffff', letterSpacing: '-0.03em' }}>
                        {fmt(telemetry.clearingTicket, false)}
                      </span>
                      <span style={{ fontFamily: mono, fontSize: '10px', color: '#71717a' }}>
                        {telemetry.verifiedListings} verified pts
                      </span>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '12px', marginTop: 'auto' }}>
                      {telemetry.sectorBreakdown.length > 0 ? (
                        telemetry.sectorBreakdown.slice(0, 4).map((sec, idx) => (
                          <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontSize: '12px', color: '#e4e4e7', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {sec.sector_name}
                              </div>
                              <div style={{ fontFamily: mono, fontSize: '8.5px', color: sec.is_empirically_verified ? '#10b981' : '#71717a' }}>
                                {sec.is_empirically_verified ? `VERIFIED · ${sec.verified_nodes} nodes` : 'CALIBRATED'}
                              </div>
                            </div>
                            <span style={{ fontFamily: mono, fontSize: '12px', fontWeight: '700', color: '#ffffff', flexShrink: 0 }}>
                              {fmt(sec.median_clearing_price_local || 0, false)}
                            </span>
                          </div>
                        ))
                      ) : (
                        <div style={{ fontSize: '12px', color: '#71717a', lineHeight: 1.55 }}>
                          Empirical street basket locked across {telemetry.verifiedMerchants.toLocaleString()} mapped local merchants in {telemetry.resolvedCity}.
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Reality Delta Panel */}
                  <div style={{ position: 'relative', background: '#060807', border: '1px solid rgba(16, 185, 129, 0.28)', borderRadius: '12px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    <CornerReticles color="rgba(16, 185, 129, 0.5)" size={7} />
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13.5px', fontWeight: '600', color: '#ffffff' }}>
                        {Icons.delta(14)}
                        Reality Delta
                      </div>
                      <span style={{ fontFamily: mono, fontSize: '11px', fontWeight: '700', color: '#10b981' }}>
                        {maxRealityDelta > 0 ? `${maxRealityDelta.toFixed(1)}% GAP` : 'VERIFIED'}
                      </span>
                    </div>

                    <div style={{ fontSize: '12.5px', color: '#d4d4d8', lineHeight: 1.6 }}>
                      {telemetry.realityDelta?.summary ||
                        telemetry.realityDelta?.headline ||
                        `Live ground telemetry verifies active corridor liquidity and street clearing prices against static regional benchmarks.`}
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '7px', marginTop: 'auto' }}>
                      {(telemetry.realityDelta?.drivers || telemetry.realityDelta?.divergences || []).slice(0, 3).map((d, i) => (
                        <div
                          key={i}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            background: '#000000',
                            border: '1px solid rgba(255,255,255,0.07)',
                            borderRadius: '6px',
                            padding: '8px 10px',
                            fontFamily: mono,
                            fontSize: '10px',
                          }}
                        >
                          <span style={{ color: '#e4e4e7' }}>{d.label || d.metric || d.title || `Driver ${i + 1}`}</span>
                          <span style={{ color: '#10b981', fontWeight: '700' }}>
                            {d.delta_pct != null ? `${Number(d.delta_pct) >= 0 ? '+' : ''}${Number(d.delta_pct).toFixed(1)}%` : d.delta || 'LIVE'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <SectionAISynthesis
                  sectionTag="03 / STREET FX & CLEARING"
                  interpretation={`Street FX is clearing at ${telemetry.effectiveFx.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${telemetry.localCurrency}/USD (${telemetry.fxSpreadPct >= 0 ? '+' : ''}${telemetry.fxSpreadPct.toFixed(2)}% vs official spot), while observed transactions in ${telemetry.resolvedCity} clear at ${fmt(telemetry.clearingTicket, false)} across ${telemetry.verifiedListings} verified local price points.`}
                  pointer={`Protect gross margins at ${profile?.businessName} by benchmarking unit prices against live clearing levels rather than stale monthly sheets. If your supplier invoices track USD, factor the ${telemetry.fxSpreadPct.toFixed(1)}% street spread into today's replenishment cost.`}
                />
              </section>
            ),
            actions: (
              <section key="actions" id="biz-sec-actions" style={{ scrollMarginTop: '140px' }}>
                <div style={{ marginBottom: '18px' }}>
                  <div style={{ fontFamily: mono, fontSize: '10px', color: '#10b981', letterSpacing: '0.12em', fontWeight: '700', marginBottom: '6px' }}>
                    {sectionCodeMap.actions} // {presetSectionTags.actions || 'DAILY EXECUTION PROTOCOL & SIGNAL FEED'}
                  </div>
                  <h2 style={{ fontSize: '24px', fontWeight: '700', color: '#ffffff', letterSpacing: '-0.03em', margin: '0 0 4px 0' }}>
                    {formatPresetTitle(presetSectionTitles.actions || 'Actionable Pointers for {businessName}', profile?.businessName)}
                  </h2>
                  <p style={{ fontSize: '13.5px', color: '#a1a1aa', margin: 0 }}>
                    Prioritized moves synthesized from live cashflow, footfall, congestion, and street FX — paired with your real-time signal log.
                  </p>
                </div>

                <div className="biz-grid-split" style={{ gap: '16px' }}>
                  {/* Executable Action Checklist */}
                  <div style={{ background: '#060606', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '12px', padding: '26px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13.5px', fontWeight: '600', color: '#ffffff' }}>
                        {Icons.playbook(14)}
                        Today&apos;s Business Action Plan
                      </div>
                      <span style={{ fontFamily: mono, fontSize: '10.5px', color: '#10b981', fontWeight: '700' }}>
                        {completedCount}/{actionItems.length} EXECUTED
                      </span>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      {actionItems.map((act) => {
                        const done = Boolean(completedActions[act.id]);
                        return (
                          <div
                            key={act.id}
                            onClick={() => toggleActionItem(act.id)}
                            style={{
                              background: done ? 'rgba(2, 44, 22, 0.22)' : '#0a0a0a',
                              border: done ? '1px solid rgba(16, 185, 129, 0.38)' : '1px solid rgba(255,255,255,0.07)',
                              borderRadius: '9px',
                              padding: '16px 18px',
                              cursor: 'pointer',
                              transition: 'all 0.18s ease',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '13px' }}>
                              <div
                                style={{
                                  width: '18px',
                                  height: '18px',
                                  borderRadius: '4px',
                                  marginTop: '2px',
                                  flexShrink: 0,
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  background: done ? '#10b981' : 'transparent',
                                  border: done ? '1px solid #10b981' : '1px solid rgba(255,255,255,0.28)',
                                }}
                              >
                                {done && (
                                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#000000" strokeWidth="3.2">
                                    <polyline points="20 6 9 17 4 12" />
                                  </svg>
                                )}
                              </div>
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div
                                  style={{
                                    fontSize: '14px',
                                    fontWeight: '600',
                                    color: done ? '#a1a1aa' : '#ffffff',
                                    textDecoration: done ? 'line-through' : 'none',
                                    lineHeight: 1.4,
                                  }}
                                >
                                  {act.title}
                                </div>
                                {act.desc && (
                                  <div style={{ fontSize: '12.5px', color: '#a1a1aa', lineHeight: 1.55, marginTop: '6px' }}>
                                    {act.desc}
                                  </div>
                                )}
                                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap', marginTop: '10px', fontFamily: mono, fontSize: '9.5px' }}>
                                  <span
                                    style={{
                                      background: act.priority === 'HIGH' ? '#ffffff' : 'rgba(255,255,255,0.07)',
                                      color: act.priority === 'HIGH' ? '#000000' : '#d4d4d8',
                                      padding: '2px 7px',
                                      borderRadius: '4px',
                                      fontWeight: '700',
                                    }}
                                  >
                                    {act.priority}
                                  </span>
                                  <span style={{ border: '1px solid rgba(255,255,255,0.12)', color: '#a1a1aa', padding: '2px 7px', borderRadius: '4px' }}>
                                    {act.tag}
                                  </span>
                                  {act.impact && <span style={{ color: '#10b981', fontWeight: '600' }}>{act.impact}</span>}
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {allActionsDone && executionAdvantage && (
                      <div
                        style={{
                          position: 'relative', marginTop: '14px',
                          background: 'rgba(2, 44, 22, 0.28)', border: '1px solid rgba(16, 185, 129, 0.45)',
                          borderRadius: '10px', padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '12px',
                          animation: 'fadeIn 0.35s ease-out',
                        }}
                      >
                        <CornerReticles color="rgba(16, 185, 129, 0.7)" size={7} />
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontFamily: mono, fontSize: '10px', fontWeight: '700', color: '#10b981', letterSpacing: '0.09em' }}>
                            {Icons.advantage(14)}
                            ALL DIRECTIVES EXECUTED // SIGNIFICANCE &amp; PROJECTED ADVANTAGE
                          </div>
                          <span style={{ fontFamily: mono, fontSize: '9.5px', color: '#ffffff', background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.16)', borderRadius: '4px', padding: '2px 7px', fontWeight: '700' }}>
                            100% LOCKED
                          </span>
                        </div>

                        <div style={{ fontSize: '13px', color: '#e4e4e7', lineHeight: 1.65 }}>
                          <strong style={{ color: '#ffffff' }}>Significance:</strong> Executing all {actionItems.length} corridor moves positions <strong style={{ color: '#ffffff' }}>{profile?.businessName}</strong> ahead of the {telemetry.peakOccObj.time} surge in {telemetry.resolvedCity}, removes checkout friction across {telemetry.cashPct != null ? `the ${telemetry.cashPct}/${telemetry.digitalPct} cash-digital split` : 'active payment rails'}, and shields replenishment margins from live street FX drift ({telemetry.fxSpreadPct >= 0 ? '+' : ''}{telemetry.fxSpreadPct.toFixed(1)}%).
                        </div>

                        <div className="biz-adv-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                          <div style={{ background: '#050807', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '7px', padding: '10px 12px' }}>
                            <div style={{ fontFamily: mono, fontSize: '8.5px', color: '#71717a', letterSpacing: '0.06em' }}>EST. DAILY CAPTURE GAIN</div>
                            <div style={{ fontFamily: mono, fontSize: '13.5px', fontWeight: '700', color: '#10b981', marginTop: '3px', fontVariantNumeric: 'tabular-nums' }}>
                              +{fmt(executionAdvantage.conservativeGain)} – {fmt(executionAdvantage.peakCaptureGain)}
                            </div>
                          </div>
                          <div style={{ background: '#050807', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '7px', padding: '10px 12px' }}>
                            <div style={{ fontFamily: mono, fontSize: '8.5px', color: '#71717a', letterSpacing: '0.06em' }}>FX MARGIN PROTECTION</div>
                            <div style={{ fontFamily: mono, fontSize: '13.5px', fontWeight: '700', color: '#ffffff', marginTop: '3px', fontVariantNumeric: 'tabular-nums' }}>
                              {executionAdvantage.fxMarginShield.toFixed(2)}% spread
                            </div>
                          </div>
                          <div style={{ background: '#050807', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '7px', padding: '10px 12px' }}>
                            <div style={{ fontFamily: mono, fontSize: '8.5px', color: '#71717a', letterSpacing: '0.06em' }}>CORRIDOR EDGE</div>
                            <div style={{ fontFamily: mono, fontSize: '13.5px', fontWeight: '700', color: '#ffffff', marginTop: '3px', fontVariantNumeric: 'tabular-nums' }}>
                              {telemetry.verifiedMerchants > 0 ? `${telemetry.verifiedMerchants.toLocaleString()} peers` : `${formatCompact(telemetry.visitorsHr)}/hr`}
                            </div>
                          </div>
                        </div>

                        <div style={{ fontSize: '12px', color: '#a7f3d0', lineHeight: 1.55 }}>
                          <strong style={{ color: '#ffffff' }}>Strategic Advantage:</strong> While surrounding operators react on stale pricing and face {telemetry.congestionRatio.toFixed(2)}x perimeter delays, your branch captures higher-intent converting traffic ({telemetry.convPct.toFixed(1)}% conversion at {fmt(telemetry.clearingTicket, false)} avg basket) calibrated from {telemetry.verifiedMerchants > 0 ? `a ${fmt(executionAdvantage.perMerchantDaily)}/day per-merchant corridor benchmark` : 'live observed clearing flow'}.
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Live Signal Feed */}
                  <div style={{ background: '#060606', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '12px', padding: '26px', display: 'flex', flexDirection: 'column' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13.5px', fontWeight: '600', color: '#ffffff' }}>
                        {Icons.velocity(14)}
                        Live Telemetry Signal Feed
                      </div>
                      <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#10b981', animation: 'pulseLive 1.8s infinite' }} />
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', flex: 1 }}>
                      {liveSignals.map((sig, i) => (
                        <div
                          key={i}
                          style={{
                            background: '#0a0a0a',
                            border: '1px solid rgba(255,255,255,0.06)',
                            borderRadius: '8px',
                            padding: '13px 14px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '5px',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontFamily: mono, fontSize: '9px' }}>
                            <span style={{ color: '#10b981', fontWeight: '700', letterSpacing: '0.07em' }}>{sig.tag}</span>
                            <span style={{ color: '#52525b' }}>{sig.time}</span>
                          </div>
                          <div style={{ fontSize: '12.5px', color: '#e4e4e7', lineHeight: 1.5 }}>{sig.text}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </section>
            ),
          };
          return sectionOrder.map((secId) => sectionNodes[secId]);
        })()}
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&display=swap');

        @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes pulseLive { 0% { opacity: 1; } 50% { opacity: 0.25; } 100% { opacity: 1; } }
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }

        .spin-anim { animation: spin 1s linear infinite; }
        .biz-input:focus { border-color: rgba(255, 255, 255, 0.45) !important; }
        .biz-primary-btn:hover { background: #e4e4e7 !important; transform: translateY(-1px); }
        .biz-outline-btn:hover { background: rgba(255,255,255,0.08) !important; border-color: rgba(255,255,255,0.3) !important; color: #ffffff !important; }
        .biz-nav-card:hover { border-color: rgba(255,255,255,0.24) !important; transform: translateY(-2px); }
        .biz-floating-dock:hover { border-color: rgba(16, 185, 129, 0.55) !important; transform: translateX(-50%) translateY(-2px) !important; }

        .biz-grid-4 { display: grid; grid-template-columns: repeat(4, 1fr); }
        .biz-grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); }
        .biz-grid-split { display: grid; grid-template-columns: 1.45fr 1fr; }

        @media (max-width: 1180px) {
          .biz-grid-4 { grid-template-columns: repeat(2, 1fr); }
          .biz-grid-3 { grid-template-columns: 1fr; }
          .biz-grid-split { grid-template-columns: 1fr; }
          .biz-synth-grid { grid-template-columns: 1fr !important; gap: 18px !important; }
          .biz-synth-right { border-left: none !important; padding-left: 0 !important; border-top: 1px solid rgba(255,255,255,0.08); padding-top: 18px; }
        }
        @media (max-width: 720px) {
          .biz-grid-4 { grid-template-columns: 1fr; }
          .biz-adv-grid { grid-template-columns: 1fr !important; }
          .biz-setup-grid { grid-template-columns: 1fr !important; }
        }
        @media (max-width: 768px) {
          .biz-floating-dock {
            bottom: calc(70px + env(safe-area-inset-bottom)) !important;
            padding: 8px 16px !important;
          }
          .biz-grid-4 {
            position: static !important;
            grid-template-columns: repeat(2, 1fr) !important;
            gap: 8px !important;
          }
          .biz-input {
            font-size: 16px !important;
          }
        }
        @media (max-width: 480px) {
          .biz-grid-4 {
            grid-template-columns: 1fr !important;
          }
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