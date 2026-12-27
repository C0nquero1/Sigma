import React, { useState, useEffect, useMemo } from 'react';

const sans = "'Inter', 'SF Pro Display', -apple-system, BlinkMacSystemFont, sans-serif";
const mono = "'JetBrains Mono', 'Geist Mono', ui-monospace, monospace";
const API_BASE = (import.meta?.env?.VITE_API_BASE_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');

/* ============================================================================
   1. SLEEK MODERNIST ARCHITECTURAL SVG ICONS
   ============================================================================ */
const IconLiveClock = ({ size = 12 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square">
    <circle cx="12" cy="12" r="9.5" strokeOpacity="0.65" />
    <path d="M12 7V12L15.5 14" stroke="#10b981" strokeWidth="1.9" />
  </svg>
);

const IconCurrencySwitch = ({ size = 12 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square">
    <path d="M7 8H19M19 8L15.5 4.5M19 8L15.5 11.5" />
    <path d="M17 16H5M5 16L8.5 12.5M5 16L8.5 19.5" stroke="#10b981" />
  </svg>
);

const IconVelocityWave = ({ size = 13 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="square">
    <path d="M2.5 13H6.5L9.5 5.5L13.5 18.5L16.5 11.5L18.5 13H21.5" />
    <circle cx="21.5" cy="13" r="1.5" fill="#10b981" stroke="none" />
  </svg>
);

const IconCalendarLedger = ({ size = 13 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="square">
    <rect x="3" y="4.5" width="18" height="16.5" rx="1.5" />
    <path d="M3 9.5H21M8 2.5V6M16 2.5V6" />
    <rect x="7" y="13" width="3" height="4" fill="#10b981" stroke="none" />
    <rect x="11.5" y="11.5" width="3" height="5.5" fill="currentColor" fillOpacity="0.45" stroke="none" />
    <rect x="16" y="14" width="2.5" height="3" fill="currentColor" fillOpacity="0.25" stroke="none" />
  </svg>
);

const IconBuyersCohort = ({ size = 13 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="square">
    <circle cx="9.5" cy="8.5" r="3" />
    <path d="M3.5 19.5C3.5 16 6.2 14 9.5 14C12.8 14 15.5 16 15.5 19.5" />
    <circle cx="17.5" cy="9.5" r="2.2" stroke="#10b981" />
    <path d="M16.5 14.3C19 14.6 20.8 16.3 20.8 19.5" stroke="#10b981" />
  </svg>
);

const IconFlowSplit = ({ size = 13 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="square">
    <rect x="3" y="5" width="18" height="3.5" rx="1" />
    <rect x="3" y="10.5" width="12" height="3.5" rx="1" stroke="#10b981" />
    <rect x="3" y="16" width="8" height="3.5" rx="1" strokeOpacity="0.55" />
  </svg>
);

const IconPeakWindows = ({ size = 13 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="square">
    <path d="M3 19H21" strokeOpacity="0.5" />
    <path d="M5 19V14M9.5 19V9M14 19V5.5M18.5 19V11.5" />
    <rect x="13" y="4.5" width="2" height="2" fill="#10b981" stroke="none" />
  </svg>
);

const IconDeltaTriangle = ({ size = 13 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="miter">
    <path d="M12 3.5L21 19.5H3L12 3.5Z" />
    <path d="M12 9.5V14" stroke="#10b981" strokeWidth="1.8" />
    <rect x="11.2" y="15.8" width="1.6" height="1.6" fill="#10b981" stroke="none" />
  </svg>
);

const IconPlaybook = ({ size = 13 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="square">
    <rect x="3.5" y="3.5" width="17" height="17" rx="1.5" />
    <path d="M8 9.5L10 11.5L14.5 7.5" stroke="#10b981" />
    <path d="M8 15.5H16" strokeOpacity="0.6" />
  </svg>
);

const IconCiteSeal = ({ size = 12 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="square">
    <rect x="4" y="3" width="16" height="18" rx="1.5" />
    <path d="M8 8.5H16M8 12H13" strokeOpacity="0.65" />
    <path d="M8.5 16L10.3 17.8L15.5 13" stroke="#10b981" strokeWidth="1.9" />
  </svg>
);

const IconForecast = ({ size = 12 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="square">
    <path d="M3 17L9 11.5L13 14.5L20.5 6.5" stroke="#10b981" />
    <path d="M16 6.5H20.5V11" stroke="#10b981" />
    <path d="M3 20H21" strokeOpacity="0.35" />
  </svg>
);

const IconPulseLayer = ({ size = 13 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="square">
    <polygon points="12,2.5 21,7.5 12,12.5 3,7.5" />
    <path d="M3 12.5L12 17.5L21 12.5" stroke="#10b981" />
    <path d="M3 17L12 22L21 17" strokeOpacity="0.45" />
  </svg>
);

const CornerReticles = ({ color = 'rgba(16, 185, 129, 0.45)', size = 6 }) => (
  <>
    <span style={{ position: 'absolute', top: 0, left: 0, width: size, height: size, borderTop: `1.5px solid ${color}`, borderLeft: `1.5px solid ${color}`, pointerEvents: 'none' }} />
    <span style={{ position: 'absolute', top: 0, right: 0, width: size, height: size, borderTop: `1.5px solid ${color}`, borderRight: `1.5px solid ${color}`, pointerEvents: 'none' }} />
    <span style={{ position: 'absolute', bottom: 0, left: 0, width: size, height: size, borderBottom: `1.5px solid ${color}`, borderLeft: `1.5px solid ${color}`, pointerEvents: 'none' }} />
    <span style={{ position: 'absolute', bottom: 0, right: 0, width: size, height: size, borderBottom: `1.5px solid ${color}`, borderRight: `1.5px solid ${color}`, pointerEvents: 'none' }} />
  </>
);

/* ============================================================================
   2. CURRENCY & LOCAL-TIME UTILITIES
   ============================================================================ */
const formatMoney = (amountLocal, currencyMode, localCurrency, fxRatePerUsd, compact = false) => {
  const num = Number(amountLocal);
  if (!Number.isFinite(num)) return '—';
  const isUsd = currencyMode === 'USD';
  const fx = Number(fxRatePerUsd) > 0 ? Number(fxRatePerUsd) : 1;
  const val = isUsd && localCurrency !== 'USD' ? num / fx : num;
  const activeCurr = isUsd ? 'USD' : (localCurrency || 'USD');

  const abs = Math.abs(val);
  const sym = activeCurr === 'USD' ? '$' : `${activeCurr} `;
  if (compact && abs >= 1_000_000_000) {
    return `${sym}${(val / 1_000_000_000).toFixed(2)}B`;
  }
  if (compact && abs >= 1_000_000) {
    return `${sym}${(val / 1_000_000).toFixed(2)}M`;
  }
  if (compact && abs >= 10_000) {
    return `${sym}${(val / 1_000).toFixed(1)}K`;
  }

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

const formatCompactNumber = (n) => {
  const v = Number(n);
  if (!Number.isFinite(v)) return '—';
  if (Math.abs(v) >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (Math.abs(v) >= 10_000) return `${(v / 1_000).toFixed(1)}K`;
  return Math.round(v).toLocaleString('en-US');
};

const DAY_CODES = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const parseShortDay = (rawLabel, fallbackIdx) => {
  const s = String(rawLabel || '').trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    const dt = new Date(`${s.slice(0, 10)}T12:00:00Z`);
    if (!Number.isNaN(dt.getTime())) {
      const dow = dt.getUTCDay();
      return { code: DAY_CODES[dow], full: DAY_NAMES[dow], dateLabel: s.slice(5, 10) };
    }
  }
  const low = s.toLowerCase();
  const matchedIdx = DAY_NAMES.findIndex((d) => low.startsWith(d.slice(0, 2).toLowerCase()));
  if (matchedIdx >= 0) {
    return { code: DAY_CODES[matchedIdx], full: DAY_NAMES[matchedIdx], dateLabel: s };
  }
  const idx = fallbackIdx % 7;
  return { code: DAY_CODES[idx], full: DAY_NAMES[idx], dateLabel: s || DAY_NAMES[idx] };
};

const useLocationClock = (ianaTimezone, fallbackHour) => {
  const [clockText, setClockText] = useState('');

  useEffect(() => {
    const compute = () => {
      const tz = String(ianaTimezone || '').trim();
      if (tz && tz.includes('/')) {
        try {
          const fmt = new Intl.DateTimeFormat('en-GB', {
            timeZone: tz,
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
          });
          setClockText(fmt.format(new Date()));
          return;
        } catch {
          // fallback below
        }
      }
      if (fallbackHour !== undefined && fallbackHour !== null) {
        setClockText(`${String(fallbackHour).padStart(2, '0')}:00`);
      } else {
        const now = new Date();
        setClockText(`${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`);
      }
    };
    compute();
    const id = setInterval(compute, 30000);
    return () => clearInterval(id);
  }, [ianaTimezone, fallbackHour]);

  return clockText;
};

/* ============================================================================
   3. HIGH-DENSITY INTERACTIVE CARD SHELL (PRESERVES BREAKDOWN & AI SYNTHESIS)
   ============================================================================ */
const InteractiveNode = ({
  cardId,
  title,
  icon,
  live = false,
  accentReticles = false,
  headerRight = null,
  aiInsight,
  deepMetrics = [],
  onCiteCard,
  children,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  return (
    <div
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        background: '#050706',
        border: `1px solid ${isHovered ? 'rgba(255, 255, 255, 0.14)' : 'rgba(255, 255, 255, 0.07)'}`,
        borderRadius: '9px',
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        overflow: 'hidden',
        transition: 'border-color 0.2s ease',
      }}
    >
      {accentReticles && (
        <CornerReticles color={isHovered ? 'rgba(16, 185, 129, 0.7)' : 'rgba(16, 185, 129, 0.35)'} size={6} />
      )}

      <div style={{ padding: '14px 15px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '7px', minWidth: 0 }}>
            <span style={{ color: '#a1a1aa', display: 'flex', alignItems: 'center', flexShrink: 0 }}>{icon}</span>
            <span
              style={{
                color: '#a1a1aa',
                fontSize: '9.5px',
                fontWeight: '650',
                textTransform: 'uppercase',
                letterSpacing: '0.09em',
                fontFamily: mono,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {title}
            </span>
            {live && (
              <span
                style={{
                  width: '5px',
                  height: '5px',
                  borderRadius: '50%',
                  background: '#10b981',
                  boxShadow: '0 0 8px rgba(16,185,129,0.8)',
                  animation: 'pulseLive 2s infinite',
                  flexShrink: 0,
                }}
              />
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
            {headerRight}
            {onCiteCard && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onCiteCard(cardId);
                }}
                title="Mint Living Citation for this card"
                style={{
                  background: 'transparent',
                  border: '1px solid rgba(255,255,255,0.08)',
                  borderRadius: '5px',
                  width: '22px',
                  height: '22px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: isHovered ? '#e4e4e7' : '#52525b',
                  cursor: 'pointer',
                  padding: 0,
                  transition: 'all 0.2s',
                }}
              >
                <IconCiteSeal size={11} />
              </button>
            )}
          </div>
        </div>

        <div>{children}</div>
      </div>

      {/* Expandable Data Breakdown & AI Synthesis Drawer */}
      <div
        style={{
          borderTop: '1px solid rgba(255,255,255,0.05)',
          background: isHovered ? 'rgba(255,255,255,0.018)' : 'transparent',
          transition: 'background 0.2s',
        }}
      >
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          style={{
            width: '100%',
            padding: '8px 15px',
            background: 'transparent',
            border: 'none',
            color: expanded ? '#d4d4d8' : '#71717a',
            fontSize: '10px',
            fontWeight: '500',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            cursor: 'pointer',
            fontFamily: sans,
          }}
        >
          <span>Data Breakdown &amp; AI Synthesis</span>
          <svg
            width="11"
            height="11"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            style={{ transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s' }}
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </button>

        <div
          style={{
            display: 'grid',
            gridTemplateRows: expanded ? '1fr' : '0fr',
            transition: 'grid-template-rows 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          <div style={{ overflow: 'hidden' }}>
            <div style={{ padding: '0 15px 14px 15px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {deepMetrics.length > 0 && (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: `repeat(${Math.min(4, deepMetrics.length)}, 1fr)`,
                    gap: '8px',
                    padding: '10px 11px',
                    background: 'rgba(255,255,255,0.025)',
                    border: '1px solid rgba(255,255,255,0.05)',
                    borderRadius: '6px',
                  }}
                >
                  {deepMetrics.slice(0, 4).map((m, i) => (
                    <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 }}>
                      <div style={{ fontSize: '8px', color: '#71717a', textTransform: 'uppercase', letterSpacing: '0.06em', fontFamily: mono }}>
                        {m.label}
                      </div>
                      <div style={{ fontSize: '10.5px', color: '#f4f4f5', fontFamily: mono, fontWeight: '600', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {m.val}
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {aiInsight && (
                <div
                  style={{
                    padding: '9px 11px',
                    borderLeft: '2px solid rgba(16, 185, 129, 0.65)',
                    background: 'rgba(2, 44, 22, 0.22)',
                    borderRadius: '0 6px 6px 0',
                  }}
                >
                  <div style={{ color: '#d4d4d8', fontSize: '11.5px', lineHeight: '1.55', fontFamily: sans }}>
                    {aiInsight}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   4. MODERNIST GENERATIVE CARD RENDERERS (DYNAMIC 6-CARD ENGINE)
   ============================================================================ */

/* --- CARD 1: MACRO CASH VELOCITY + 24HR PREDICTIVE CASHFLOW PROJECTION --- */
const MacroVelocityHeroCard = ({ card, ctx, fmt, onCiteCard }) => {
  const [viewMode, setViewMode] = useState('live'); // 'live' | 'forecast24h'
  const liveDet = ctx.liveDet;
  const mlProj = ctx.mlProj;

  const isOpen = liveDet.is_currently_open !== false;
  const hourlyBenchmark = Number(liveDet.verified_velocity_floor_local || liveDet.active_trading_hour_benchmark_local || 0);
  const hourlyLiveNow = Number(liveDet.live_instantaneous_velocity_local ?? (isOpen ? hourlyBenchmark : 0));
  const dailyCashflow = Number(liveDet.projected_daily_cashflow_local || ctx.legacyDailyVolume || 0);
  const displayMain = hourlyLiveNow > 0 ? hourlyLiveNow : hourlyBenchmark;

  // 24h Predictive Cashflow Extraction (ML Ridge)
  const next24hHourly = Number(
    mlProj.next_24h_projected_hourly_velocity_local ??
      mlProj.next_24h_hourly_velocity_local ??
      mlProj.predicted_next_24h_hourly_velocity ??
      mlProj.next_24h_hourly_velocity ??
      hourlyBenchmark
  );
  const activeHrs = Number(ctx.empScope.active_operating_hours || 11);
  const proj24hTotal = Number(
    mlProj.next_24h_cumulative_cashflow_local ??
      mlProj.projected_24h_cashflow_local ??
      (next24hHourly * activeHrs)
  );
  const proj7dTotal = Number(
    mlProj.projected_7d_cumulative_cashflow_local ??
      mlProj.seven_day_cumulative_cashflow_local ??
      mlProj.cumulative_7d_cashflow_local ??
      mlProj.predicted_7d_cashflow_local ??
      (proj24hTotal * 7)
  );
  const r2Score = mlProj.r2_goodness_of_fit ?? mlProj.r2_score ?? mlProj.model_r2 ?? null;
  const delta24hPct = hourlyBenchmark > 0 ? ((next24hHourly - hourlyBenchmark) / hourlyBenchmark) * 100 : 0;

  const rawSeries = useMemo(() => {
    const hist = ctx.tempMob.observed_hourly_histogram || {};
    const keys = Object.keys(hist).map(Number).filter((n) => !Number.isNaN(n)).sort((a, b) => a - b);
    if (viewMode === 'live' && keys.length >= 4) {
      return keys.slice(0, 12).map((k) => Number(hist[k] || 10));
    }
    if (viewMode === 'forecast24h') {
      const fCurve = mlProj.hourly_24h_curve || mlProj.forecast_curve || [];
      if (Array.isArray(fCurve) && fCurve.length >= 4) {
        return fCurve.slice(0, 12).map((pt) => Number(typeof pt === 'object' ? (pt.value ?? pt.velocity ?? pt.cashflow ?? 1) : pt));
      }
      return [0.35, 0.55, 0.82, 1.0, 1.12, 0.96, 0.72, 0.48].map((m) => Math.max(1, next24hHourly * m));
    }
    return [42, 54, 68, 84, 79, 91, 88, 94];
  }, [viewMode, ctx.tempMob, mlProj, next24hHourly]);

  const svgPoints = useMemo(() => {
    const w = 156;
    const h = 40;
    const maxV = Math.max(...rawSeries, 1);
    const minV = Math.min(...rawSeries, 0);
    const span = Math.max(maxV - minV, 1);
    const step = w / Math.max(1, rawSeries.length - 1);
    const pts = rawSeries.map((v, i) => ({
      x: Number((i * step).toFixed(1)),
      y: Number((h - 5 - ((v - minV) / span) * (h - 10)).toFixed(1)),
    }));
    const line = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
    const area = `${line} L ${w} ${h} L 0 ${h} Z`;
    return { line, area, last: pts[pts.length - 1] || { x: w, y: h / 2 } };
  }, [rawSeries]);

  const modeToggle = (
    <div
      style={{
        display: 'inline-flex',
        background: '#0b0e0d',
        border: '1px solid rgba(255,255,255,0.09)',
        borderRadius: '6px',
        padding: '2px',
        gap: '2px',
      }}
    >
      {[
        { id: 'live', label: 'LIVE' },
        { id: 'forecast24h', label: '24H PROJ' },
      ].map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => setViewMode(t.id)}
          style={{
            border: 'none',
            borderRadius: '4px',
            padding: '3px 7px',
            fontSize: '9px',
            fontFamily: mono,
            fontWeight: '700',
            letterSpacing: '0.04em',
            cursor: 'pointer',
            background: viewMode === t.id ? '#ffffff' : 'transparent',
            color: viewMode === t.id ? '#000000' : '#71717a',
            transition: 'all 0.18s ease',
          }}
        >
          {t.label}
        </button>
      ))}
    </div>
  );

  const deepMetrics =
    viewMode === 'forecast24h'
      ? [
          { label: 'Next 24h/hr', val: fmt(next24hHourly, true) },
          { label: '24h Total', val: fmt(proj24hTotal, true) },
          { label: '7d Cumul.', val: fmt(proj7dTotal, true) },
          { label: 'Ridge R²', val: r2Score != null ? Number(r2Score).toFixed(2) : 'LIVE' },
        ]
      : [
          { label: 'Live Now', val: fmt(hourlyLiveNow, true) },
          { label: 'Trading/hr', val: fmt(hourlyBenchmark, true) },
          { label: 'Daily Flow', val: fmt(dailyCashflow, true) },
          { label: 'Clearing Tkt', val: fmt(liveDet.average_stall_ticket_local || ctx.pricing.price || 0, false) },
        ];

  return (
    <InteractiveNode
      cardId={card?.card_id || 'macro_velocity_hero'}
      title={viewMode === 'forecast24h' ? 'Predictive Cashflow · 24H' : (card?.title || 'Capital Velocity')}
      icon={viewMode === 'forecast24h' ? <IconForecast size={13} /> : <IconVelocityWave size={13} />}
      live={viewMode === 'live' && isOpen}
      accentReticles={true}
      headerRight={modeToggle}
      onCiteCard={onCiteCard}
      deepMetrics={deepMetrics}
      aiInsight={
        card?.ai_synthesis ||
        card?.summary ||
        (viewMode === 'forecast24h'
          ? `ML Ridge regression projects ${fmt(proj24hTotal, true)} over the next 24 hours (${fmt(next24hHourly, true)}/hr active benchmark) and ${fmt(proj7dTotal, true)} across the 7-day horizon.`
          : `Observed corridor velocity is ${fmt(hourlyBenchmark, true)}/hr during active trading (${fmt(dailyCashflow, true)} daily). Phase: ${ctx.operatingPhase}.`)
      }
    >
      {viewMode === 'live' ? (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: '12px' }}>
          <div>
            <div style={{ color: '#ffffff', fontSize: '23px', fontWeight: '700', fontFamily: mono, letterSpacing: '-0.04em', lineHeight: 1.1 }}>
              {fmt(displayMain, true)}
              <span style={{ fontSize: '11px', color: '#71717a', fontWeight: '500', marginLeft: '4px' }}>/hr</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '6px', flexWrap: 'wrap' }}>
              <span
                style={{
                  fontFamily: mono,
                  fontSize: '9.5px',
                  fontWeight: '600',
                  color: isOpen ? '#10b981' : '#a1a1aa',
                  background: isOpen ? 'rgba(2, 44, 22, 0.65)' : 'rgba(255,255,255,0.05)',
                  border: isOpen ? '1px solid rgba(16, 185, 129, 0.35)' : '1px solid rgba(255,255,255,0.1)',
                  padding: '2px 6px',
                  borderRadius: '4px',
                }}
              >
                {isOpen ? 'LIVE TRADING' : 'BENCHMARK (CLOSED NOW)'}
              </span>
              <span style={{ fontFamily: mono, fontSize: '10px', color: '#71717a' }}>
                Daily: <strong style={{ color: '#e4e4e7' }}>{fmt(dailyCashflow, true)}</strong>
              </span>
            </div>
          </div>

          <div style={{ width: '148px', height: '40px', flexShrink: 0 }}>
            <svg width="100%" height="100%" viewBox="0 0 156 40" style={{ overflow: 'visible' }}>
              {Number(displayMain) > 0 || Number(dailyCashflow) > 0 ? (
                <>
                  <defs>
                    <linearGradient id="sigmaVelArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#10b981" stopOpacity="0.28" />
                      <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <path d={svgPoints.area} fill="url(#sigmaVelArea)" />
                  <path d={svgPoints.line} fill="none" stroke="#10b981" strokeWidth="1.5" strokeLinejoin="round" />
                  <circle cx={svgPoints.last.x} cy={svgPoints.last.y} r="2.4" fill="#ffffff" />
                </>
              ) : (
                <>
                  <line x1="0" y1="32" x2="156" y2="32" stroke="#52525b" strokeWidth="1.5" strokeDasharray="3 3" />
                  <circle cx="156" cy="32" r="2.2" fill="#71717a" />
                </>
              )}
            </svg>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: '12px' }}>
            <div>
              <div style={{ fontFamily: mono, fontSize: '9px', color: '#71717a', letterSpacing: '0.07em', marginBottom: '3px' }}>
                24HR PREDICTIVE CASHFLOW
              </div>
              <div style={{ color: '#ffffff', fontSize: '22px', fontWeight: '700', fontFamily: mono, letterSpacing: '-0.04em', lineHeight: 1.1 }}>
                {fmt(proj24hTotal, true)}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '6px' }}>
                <span style={{ fontFamily: mono, fontSize: '10px', color: Number(proj24hTotal) > 0 ? '#10b981' : '#71717a', fontWeight: '600' }}>
                  {delta24hPct >= 0 ? '+' : ''}{delta24hPct.toFixed(1)}% vs baseline
                </span>
                {r2Score != null && (
                  <span style={{ fontFamily: mono, fontSize: '9.5px', color: '#71717a' }}>
                    R² {Number(r2Score).toFixed(2)}
                  </span>
                )}
              </div>
            </div>

            <div style={{ width: '148px', height: '40px', flexShrink: 0 }}>
              <svg width="100%" height="100%" viewBox="0 0 156 40" style={{ overflow: 'visible' }}>
                {Number(proj24hTotal) > 0 ? (
                  <>
                    <defs>
                      <linearGradient id="sigmaProjArea" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#ffffff" stopOpacity="0.18" />
                        <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <path d={svgPoints.area} fill="url(#sigmaProjArea)" />
                    <path d={svgPoints.line} fill="none" stroke="#10b981" strokeWidth="1.5" strokeDasharray="3.5 2.5" strokeLinejoin="round" />
                    <circle cx={svgPoints.last.x} cy={svgPoints.last.y} r="2.6" fill="#10b981" stroke="#ffffff" strokeWidth="1" />
                  </>
                ) : (
                  <>
                    <line x1="0" y1="32" x2="156" y2="32" stroke="#52525b" strokeWidth="1.5" strokeDasharray="3 3" />
                    <circle cx="156" cy="32" r="2.2" fill="#71717a" />
                  </>
                )}
              </svg>
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: '6px',
              paddingTop: '8px',
              borderTop: '1px solid rgba(255,255,255,0.05)',
            }}
          >
            {[
              { k: 'NEXT 24H/HR', v: fmt(next24hHourly, true) },
              { k: '24H HORIZON', v: fmt(proj24hTotal, true) },
              { k: '7D CUMULATIVE', v: fmt(proj7dTotal, true) },
            ].map((item) => (
              <div key={item.k} style={{ background: '#090c0b', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '6px', padding: '7px 8px' }}>
                <div style={{ fontFamily: mono, fontSize: '8px', color: '#71717a', letterSpacing: '0.05em' }}>{item.k}</div>
                <div style={{ fontFamily: mono, fontSize: '11.5px', color: '#f4f4f5', fontWeight: '650', marginTop: '2px' }}>{item.v}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </InteractiveNode>
  );
};

/* --- CARD 2: 7-DAY HISTORICAL LEDGER WITH WEEK / DAY TOGGLE (Mo, Tu, We, Th, Fr, Sa, Su) --- */
const SevenDayLedgerCard = ({ card, ctx, fmt, onCiteCard }) => {
  const [selectedView, setSelectedView] = useState('WEEK'); // 'WEEK' or index 0..6

  const ledgerDays = useMemo(() => {
    const raw = ctx.historical7d || [];
    const activeHrs = Number(ctx.empScope.active_operating_hours || 11);
    const fallbackDaily = Number(ctx.liveDet.projected_daily_cashflow_local || ctx.legacyDailyVolume || 0);

    if (Array.isArray(raw) && raw.length > 0) {
      return raw.slice(-7).map((row, idx) => {
        const meta = parseShortDay(row.date || row.day || row.label, idx);
        const dailyVal = Number(
          row.daily_cashflow_local ??
            row.cashflow_local ??
            row.volume ??
            row.value ??
            ((Number(row.hourly_velocity_local || 0) * activeHrs) || fallbackDaily)
        );
        return {
          idx,
          code: meta.code,
          fullDay: meta.full,
          dateLabel: meta.dateLabel,
          value: Math.max(0, dailyVal),
          hourly: Number(row.hourly_velocity_local || (dailyVal / Math.max(1, activeHrs))),
          rainMm: Number(row.precipitation_mm ?? row.rain_mm ?? 0),
          tempC: row.temperature_c ?? row.temp_c ?? null,
          recorded: Boolean(row.recorded_in_ledger ?? row.is_recorded ?? false),
        };
      });
    }

    const today = new Date();
    const weights = [0.86, 0.94, 0.91, 1.04, 1.12, 1.08, 1.0];
    return weights.map((w, i) => {
      const dt = new Date(today.getTime() - (6 - i) * 86400000);
      const dow = dt.getDay();
      const val = fallbackDaily * w;
      return {
        idx: i,
        code: DAY_CODES[dow],
        fullDay: DAY_NAMES[dow],
        dateLabel: dt.toISOString().slice(5, 10),
        value: Math.max(0, val),
        hourly: val / Math.max(1, activeHrs),
        rainMm: 0,
        tempC: null,
        recorded: false,
      };
    });
  }, [ctx.historical7d, ctx.empScope, ctx.liveDet, ctx.legacyDailyVolume]);

  const maxDayVal = Math.max(...ledgerDays.map((d) => d.value), 1);
  const weekTotal = ledgerDays.reduce((acc, d) => acc + d.value, 0);
  const weekAvg = weekTotal / Math.max(1, ledgerDays.length);
  const peakDay = ledgerDays.reduce((best, d) => (d.value > best.value ? d : best), ledgerDays[0] || { fullDay: '—', value: 0 });
  const activeDay = selectedView === 'WEEK' ? null : ledgerDays[selectedView] || ledgerDays[ledgerDays.length - 1];
  const dayDeltaPct = activeDay && weekAvg > 0 ? ((activeDay.value - weekAvg) / weekAvg) * 100 : 0;

  const ledgerToggle = (
    <button
      type="button"
      onClick={() => setSelectedView(selectedView === 'WEEK' ? ledgerDays.length - 1 : 'WEEK')}
      title="Toggle between 7-Day Week Overview and Individual Past Day"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '5px',
        background: selectedView === 'WEEK' ? '#0b0e0d' : '#ffffff',
        color: selectedView === 'WEEK' ? '#d4d4d8' : '#000000',
        border: '1px solid rgba(255,255,255,0.14)',
        borderRadius: '5px',
        padding: '3px 8px',
        fontSize: '9px',
        fontFamily: mono,
        fontWeight: '700',
        cursor: 'pointer',
        transition: 'all 0.18s ease',
      }}
    >
      <span>{selectedView === 'WEEK' ? 'WEEK' : activeDay?.code?.toUpperCase()}</span>
    </button>
  );

  return (
    <InteractiveNode
      cardId={card?.card_id || 'seven_day_ledger'}
      title={card?.title || '7-Day Cashflow Ledger'}
      icon={<IconCalendarLedger size={13} />}
      live={false}
      headerRight={ledgerToggle}
      onCiteCard={onCiteCard}
      deepMetrics={[
        { label: '7D Total', val: fmt(weekTotal, true) },
        { label: 'Daily Avg', val: fmt(weekAvg, true) },
        { label: 'Peak Day', val: peakDay ? `${peakDay.code} · ${fmt(peakDay.value, true)}` : '—' },
        { label: 'Active Days', val: `${ledgerDays.length}/7` },
      ]}
      aiInsight={
        card?.ai_synthesis ||
        card?.summary ||
        `Trailing 7-day corridor volume totals ${fmt(weekTotal, true)} (avg ${fmt(weekAvg, true)}/day), peaking on ${peakDay?.fullDay || '—'} at ${fmt(peakDay?.value || 0, true)}.`
      }
    >
      {/* Interactive Week + Past Day Selector (Week | Mo Tu We Th Fr Sa Su) */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '4px',
          marginBottom: '12px',
          background: '#090b0a',
          border: '1px solid rgba(255,255,255,0.06)',
          borderRadius: '6px',
          padding: '3px',
        }}
      >
        <button
          type="button"
          onClick={() => setSelectedView('WEEK')}
          style={{
            border: 'none',
            borderRadius: '4px',
            padding: '4px 7px',
            fontSize: '9px',
            fontFamily: mono,
            fontWeight: '700',
            cursor: 'pointer',
            background: selectedView === 'WEEK' ? '#ffffff' : 'transparent',
            color: selectedView === 'WEEK' ? '#000000' : '#71717a',
            transition: 'all 0.15s ease',
          }}
        >
          Week
        </button>

        <div style={{ width: '1px', height: '12px', background: 'rgba(255,255,255,0.08)', margin: '0 1px' }} />

        {ledgerDays.map((d) => {
          const isSel = selectedView === d.idx;
          return (
            <button
              key={`${d.code}-${d.idx}`}
              type="button"
              onClick={() => setSelectedView(isSel ? 'WEEK' : d.idx)}
              title={`${d.fullDay} (${d.dateLabel})`}
              style={{
                flex: 1,
                border: 'none',
                borderRadius: '4px',
                padding: '4px 0',
                fontSize: '9px',
                fontFamily: mono,
                fontWeight: isSel ? '700' : '500',
                cursor: 'pointer',
                background: isSel ? 'rgba(16, 185, 129, 0.22)' : 'transparent',
                color: isSel ? '#10b981' : '#a1a1aa',
                outline: isSel ? '1px solid rgba(16, 185, 129, 0.45)' : 'none',
                transition: 'all 0.15s ease',
              }}
            >
              {d.code}
            </button>
          );
        })}
      </div>

      {selectedView === 'WEEK' ? (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '10px' }}>
            <div>
              <div style={{ fontFamily: mono, fontSize: '18px', fontWeight: '700', color: '#ffffff', letterSpacing: '-0.03em' }}>
                {fmt(weekTotal, true)}
              </div>
              <div style={{ fontSize: '10px', color: '#71717a', marginTop: '1px' }}>
                Trailing 7-day volume · click any day to inspect
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontFamily: mono, fontSize: '9px', color: '#71717a' }}>DAILY AVG</div>
              <div style={{ fontFamily: mono, fontSize: '11.5px', fontWeight: '600', color: '#d4d4d8' }}>
                {fmt(weekAvg, true)}
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${ledgerDays.length}, 1fr)`, gap: '6px', alignItems: 'end', height: '74px', paddingTop: '8px' }}>
            {ledgerDays.map((d) => {
              const hasVolume = Number(weekTotal) > 0 && ledgerDays.some((x) => Number(x.value) > 0);
              const pct = hasVolume && Number(d.value) > 0 ? Math.max(14, Math.round((d.value / maxDayVal) * 100)) : 8;
              const isPeak = hasVolume && d.idx === peakDay?.idx;
              const isLatest = hasVolume && d.idx === ledgerDays.length - 1;
              return (
                <div
                  key={`bar-${d.idx}`}
                  onClick={() => setSelectedView(d.idx)}
                  style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '5px', height: '100%', justifyContent: 'flex-end', cursor: 'pointer' }}
                >
                  <div
                    style={{
                      width: '100%',
                      maxWidth: '28px',
                      height: `${pct}%`,
                      borderRadius: '3px 3px 1px 1px',
                      background: isLatest
                        ? 'linear-gradient(180deg, #10b981 0%, rgba(16, 185, 129, 0.35) 100%)'
                        : isPeak
                        ? 'linear-gradient(180deg, #ffffff 0%, rgba(255, 255, 255, 0.25) 100%)'
                        : 'rgba(255, 255, 255, 0.14)',
                      borderTop: isLatest ? '1.5px solid #34d399' : isPeak ? '1.5px solid #ffffff' : '1px solid rgba(255,255,255,0.18)',
                      transition: 'height 0.25s ease',
                    }}
                  />
                  <span style={{ fontFamily: mono, fontSize: '9px', color: isLatest ? '#10b981' : '#71717a', fontWeight: isLatest ? '700' : '500' }}>
                    {d.code}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        activeDay && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <div style={{ fontFamily: mono, fontSize: '9.5px', color: '#10b981', letterSpacing: '0.07em', textTransform: 'uppercase' }}>
                  {activeDay.fullDay} // {activeDay.dateLabel}
                </div>
                <div style={{ fontFamily: mono, fontSize: '21px', fontWeight: '700', color: '#ffffff', letterSpacing: '-0.03em', marginTop: '3px' }}>
                  {fmt(activeDay.value, true)}
                </div>
              </div>
              <div
                style={{
                  fontFamily: mono,
                  fontSize: '10px',
                  fontWeight: '700',
                  color: dayDeltaPct >= 0 ? '#10b981' : '#d4d4d8',
                  background: dayDeltaPct >= 0 ? 'rgba(2, 44, 22, 0.65)' : 'rgba(255,255,255,0.05)',
                  border: dayDeltaPct >= 0 ? '1px solid rgba(16, 185, 129, 0.35)' : '1px solid rgba(255,255,255,0.1)',
                  padding: '3px 7px',
                  borderRadius: '4px',
                }}
              >
                {dayDeltaPct >= 0 ? '+' : ''}{dayDeltaPct.toFixed(1)}% vs 7d avg
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
              <div style={{ background: '#090b0a', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '6px', padding: '7px 8px' }}>
                <div style={{ fontFamily: mono, fontSize: '8px', color: '#71717a' }}>HOURLY RATE</div>
                <div style={{ fontFamily: mono, fontSize: '11px', color: '#f4f4f5', fontWeight: '600', marginTop: '2px' }}>{fmt(activeDay.hourly, true)}</div>
              </div>
              <div style={{ background: '#090b0a', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '6px', padding: '7px 8px' }}>
                <div style={{ fontFamily: mono, fontSize: '8px', color: '#71717a' }}>WEATHER</div>
                <div style={{ fontFamily: mono, fontSize: '11px', color: '#f4f4f5', fontWeight: '600', marginTop: '2px' }}>
                  {activeDay.rainMm.toFixed(1)}mm{activeDay.tempC != null ? ` · ${Math.round(activeDay.tempC)}°` : ''}
                </div>
              </div>
              <div style={{ background: '#090b0a', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '6px', padding: '7px 8px' }}>
                <div style={{ fontFamily: mono, fontSize: '8px', color: '#71717a' }}>LEDGER</div>
                <div style={{ fontFamily: mono, fontSize: '10.5px', color: '#10b981', fontWeight: '600', marginTop: '2px' }}>
                  {activeDay.recorded ? 'RECORDED' : 'CALIBRATED'}
                </div>
              </div>
            </div>
          </div>
        )
      )}
    </InteractiveNode>
  );
};

/* --- CARD 3: LIVE ACTIVE BUYERS & CONVERSION COHORT --- */
const LiveActiveBuyersCard = ({ card, ctx, onCiteCard }) => {
  const liveDet = ctx.liveDet;
  const rawCrowd = ctx.rawCrowd;

  const isOpen = liveDet.is_currently_open !== false;
  const liveBuyers = Number(liveDet.active_buyers_live ?? 0);
  const tradingBuyers = Number(liveDet.trading_benchmark_active_buyers ?? liveBuyers);
  const visitorsHr = Number(liveDet.trading_benchmark_hourly_visitors || liveDet.hourly_visitors_footfall || 0);
  const convPct = Number(liveDet.physical_conversion_rate_pct || 0);
  const dwellMins = Number(rawCrowd.device_dwell_time_minutes || 0);
  const footKmh = Number(rawCrowd.foot_velocity_kmh || 0);
  const convertingHr = Number(liveDet.trading_benchmark_hourly_converting_buyers || Math.round(visitorsHr * (convPct / 100)));

  const stages = [
    { label: 'VISIT/HR', val: formatCompactNumber(visitorsHr), pct: 100, accent: false },
    { label: 'BUYERS/HR', val: formatCompactNumber(convertingHr), pct: Math.max(12, Math.min(100, Math.round(convPct))), accent: true },
    {
      label: 'ACTIVE NOW',
      val: formatCompactNumber(isOpen ? liveBuyers : tradingBuyers),
      pct: Math.max(10, Math.min(100, visitorsHr > 0 ? Math.round(((isOpen ? liveBuyers : tradingBuyers) / visitorsHr) * 100) : 25)),
      accent: true,
    },
  ];

  return (
    <InteractiveNode
      cardId={card?.card_id || 'live_active_buyers'}
      title={card?.title || 'Live Active Buyers'}
      icon={<IconBuyersCohort size={13} />}
      live={isOpen}
      onCiteCard={onCiteCard}
      deepMetrics={[
        { label: 'Live Now', val: formatCompactNumber(liveBuyers) },
        { label: 'Benchmark', val: formatCompactNumber(tradingBuyers) },
        { label: 'Dwell Time', val: dwellMins > 0 ? `${dwellMins.toFixed(0)}m` : '—' },
        { label: 'Conversion', val: `${convPct.toFixed(1)}%` },
      ]}
      aiInsight={
        card?.ai_synthesis ||
        card?.summary ||
        `Corridor sustains ${formatCompactNumber(visitorsHr)} visitors/hr during active trading with ${convPct.toFixed(1)}% conversion (${dwellMins > 0 ? `${dwellMins.toFixed(0)}m avg dwell` : 'empirical dwell'}${footKmh > 0 ? ` · ${footKmh}km/h reach` : ''}).`
      }
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '12px' }}>
        <div style={{ fontFamily: mono, fontSize: '21px', fontWeight: '700', color: '#ffffff', letterSpacing: '-0.03em', lineHeight: 1.1 }}>
          {formatCompactNumber(isOpen ? liveBuyers : tradingBuyers)}
          <span style={{ fontSize: '10.5px', color: '#71717a', fontWeight: '500', marginLeft: '6px' }}>
            {isOpen ? 'active on ground' : 'trading cohort'}
          </span>
        </div>
        <div style={{ fontFamily: mono, fontSize: '10px', color: '#10b981', fontWeight: '600' }}>
          {convPct.toFixed(1)}% CONV · {dwellMins > 0 ? `${dwellMins.toFixed(0)}m` : '—'}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', alignItems: 'end', height: '58px' }}>
        {stages.map((st) => (
          <div key={st.label} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', height: '100%', justifyContent: 'flex-end' }}>
            <span style={{ fontFamily: mono, fontSize: '9.5px', color: st.accent ? '#f4f4f5' : '#a1a1aa', fontWeight: '600' }}>
              {st.val}
            </span>
            <div style={{ width: '100%', height: '24px', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
              <div
                style={{
                  width: '100%',
                  height: `${Math.max(18, st.pct)}%`,
                  borderRadius: '2px',
                  background: st.accent ? 'rgba(16, 185, 129, 0.35)' : 'rgba(255, 255, 255, 0.1)',
                  borderTop: st.accent ? '1.5px solid #10b981' : '1px solid rgba(255,255,255,0.2)',
                }}
              />
            </div>
            <span style={{ fontFamily: mono, fontSize: '7.5px', color: '#71717a', letterSpacing: '0.04em' }}>{st.label}</span>
          </div>
        ))}
      </div>
    </InteractiveNode>
  );
};

/* --- CARD 4: FLOW CHANNELS & SETTLEMENT SPLIT --- */
const FlowChannelSplitCard = ({ card, ctx, fmt, onCiteCard }) => {
  const floatM = ctx.liveDet.treasury_float_metrics || {};
  const gw = ctx.gateway;
  const forex = ctx.forex;

  const rawDigShare = floatM.digital_tender_share_estimate;
  const digProv = String(floatM.digital_tender_share_provenance || '');
  const isDigVerified = Boolean(floatM.is_digital_tender_verified);
  const hasTenderSensor = digProv !== 'NO_CICO_OR_TENDER_SENSOR' && rawDigShare != null && Number.isFinite(Number(rawDigShare));
  const digitalPct = hasTenderSensor ? Math.round(Math.max(0, Math.min(100, Number(rawDigShare) * 100))) : 0;
  const cashPct = hasTenderSensor ? Math.max(0, 100 - digitalPct) : 0;
  const tenderBadge = !hasTenderSensor
    ? 'NO SENSOR'
    : !isDigVerified
    ? (digProv.includes('PRIOR') ? 'UNVERIFIED PRIOR' : 'ESTIMATED')
    : null;
  const cicoNodes = Number(gw.cico_nodes_count ?? gw.mapped_cico_nodes ?? 0);
  const switchMs = Number(gw.switch_latency_ms ?? gw.sovereign_switch_latency_ms ?? 0);
  const dsoDays = floatM.days_sales_outstanding_dso;
  const inTransit = Number(floatM.in_transit_settlement_float_local || 0);
  const rails = (gw.discovered_local_rails || forex.active_networks_detected || []).slice(0, 3);

  return (
    <InteractiveNode
      cardId={card?.card_id || 'flow_channel_split'}
      title={card?.title || 'Flow & Settlement Split'}
      icon={<IconFlowSplit size={13} />}
      live={false}
      onCiteCard={onCiteCard}
      deepMetrics={[
        { label: 'Physical Cash', val: hasTenderSensor ? `${cashPct}%` : 'N/A' },
        { label: 'Digital Rails', val: hasTenderSensor ? `${digitalPct}%` : 'N/A' },
        { label: 'CICO Nodes', val: String(cicoNodes) },
        { label: 'Switch Ping', val: switchMs > 0 ? `${Math.round(switchMs)}ms` : '—' },
      ]}
      aiInsight={
        card?.ai_synthesis ||
        card?.summary ||
        (hasTenderSensor
          ? `${cashPct}% physical cash vs. ${digitalPct}% digital settlement${tenderBadge ? ` (${tenderBadge.toLowerCase()})` : ''} across ${cicoNodes} verified nearby CICO nodes. In-transit float: ${fmt(inTransit, true)}${dsoDays != null ? ` (DSO ${dsoDays}d)` : ''}.`
          : `No live tender-share sensor or split estimate observed for this corridor (${cicoNodes} nearby CICO nodes).`)
      }
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '8px', gap: '8px', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          {hasTenderSensor ? (
            <>
              <span style={{ fontFamily: mono, fontSize: '15px', fontWeight: '700', color: '#ffffff' }}>
                {cashPct}% <span style={{ fontSize: '9.5px', color: '#71717a', fontWeight: '500' }}>CASH</span>
              </span>
              <span style={{ color: 'rgba(255,255,255,0.2)' }}>/</span>
              <span style={{ fontFamily: mono, fontSize: '15px', fontWeight: '700', color: isDigVerified ? '#10b981' : '#a1a1aa' }}>
                {digitalPct}% <span style={{ fontSize: '9.5px', color: '#71717a', fontWeight: '500' }}>DIGITAL</span>
              </span>
            </>
          ) : (
            <span style={{ fontFamily: mono, fontSize: '12px', fontWeight: '600', color: '#71717a' }}>
              TENDER SPLIT UNAVAILABLE
            </span>
          )}
          {tenderBadge && (
            <span
              style={{
                fontFamily: mono,
                fontSize: '8.5px',
                fontWeight: '700',
                letterSpacing: '0.04em',
                color: hasTenderSensor ? '#f59e0b' : '#71717a',
                background: hasTenderSensor ? 'rgba(245,158,11,0.10)' : 'rgba(255,255,255,0.04)',
                border: hasTenderSensor ? '1px solid rgba(245,158,11,0.35)' : '1px solid rgba(255,255,255,0.10)',
                borderRadius: '4px',
                padding: '1px 5px',
              }}
            >
              {tenderBadge}
            </span>
          )}
        </div>
        <span style={{ fontFamily: mono, fontSize: '9.5px', color: '#a1a1aa' }}>
          {cicoNodes} CICO · {switchMs > 0 ? `${Math.round(switchMs)}ms` : 'LIVE'}
        </span>
      </div>

      <div style={{ display: 'flex', width: '100%', height: '6px', borderRadius: '3px', overflow: 'hidden', gap: '2px', background: '#141918', marginBottom: '10px' }}>
        {hasTenderSensor && (
          <>
            <div style={{ width: `${cashPct}%`, background: isDigVerified ? '#ffffff' : 'rgba(255,255,255,0.45)', transition: 'width 0.3s ease' }} />
            <div style={{ width: `${digitalPct}%`, background: isDigVerified ? '#10b981' : 'rgba(16,185,129,0.45)', transition: 'width 0.3s ease' }} />
          </>
        )}
      </div>

      {rails.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
          {rails.map((r, i) => (
            <span
              key={`${r}-${i}`}
              style={{
                fontFamily: mono,
                fontSize: '9px',
                color: '#a1a1aa',
                background: 'rgba(255,255,255,0.03)',
                border: '1px solid rgba(255,255,255,0.07)',
                borderRadius: '4px',
                padding: '2px 6px',
                maxWidth: '140px',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {r}
            </span>
          ))}
        </div>
      )}
    </InteractiveNode>
  );
};

/* --- CARD 5: PEAK & LOW TRADING WINDOWS (OBSERVED HOURLY EQUALIZER) --- */
const PeakLowWindowsCard = ({ card, ctx, onCiteCard }) => {
  const hist = ctx.tempMob.observed_hourly_histogram || {};
  const openHr = Number(ctx.empScope.open_hour ?? 8);
  const closeHr = Number(ctx.empScope.close_hour ?? 20);
  const peakStart = Number(ctx.empScope.peak_start_hour ?? 12);
  const peakEnd = Number(ctx.empScope.peak_end_hour ?? 16);
  const localHr = Number(ctx.planetPhys.local_hour ?? 12);

  const backendBars = Array.isArray(card?.visual_spec?.hourly_bars) ? card.visual_spec.hourly_bars : [];
  const curveProvenance = card?.visual_spec?.curve_provenance || (Object.keys(hist).length >= 6 ? 'MEASURED' : 'MODELED_DIURNAL');
  const bars = useMemo(() => {
    const keys = Object.keys(hist).map(Number).filter((n) => !Number.isNaN(n)).sort((a, b) => a - b);
    if (keys.length >= 6) {
      return keys.map((h) => ({ hour: h, pct: Number(hist[h] || 0), src: 'MEASURED' }));
    }
    if (backendBars.length >= 12) {
      const win = backendBars.filter((b) => Number(b.hour) >= 5 && Number(b.hour) <= 23);
      const srcRows = win.length >= 12 ? win : backendBars;
      return srcRows.map((b) => ({
        hour: Number(b.hour),
        pct: Number(b.intensity_pct || 0),
        src: b.source || 'MODELED_DIURNAL_CURVE',
      }));
    }
    const span = Math.max(2, closeHr > openHr ? closeHr - openHr : 24 - openHr + closeHr);
    const pMid = peakEnd >= peakStart ? (peakStart + peakEnd) / 2 : peakStart;
    const pSig = Math.max(1.6, (peakEnd > peakStart ? peakEnd - peakStart : 3) * 0.65);
    const list = [];
    for (let h = 6; h <= 22; h += 1) {
      let pct = 0;
      if (h >= openHr && h < closeHr) {
        const env = Math.sin(Math.PI * (((h - openHr) + 0.5) / span));
        const g1 = Math.exp(-0.5 * (((h - pMid) / pSig) ** 2));
        pct = Math.max(18, Math.min(94, Math.round(20 + (0.35 * env + 0.65 * g1) * 71)));
      }
      list.push({ hour: h, pct, src: 'MODELED_FALLBACK' });
    }
    return list;
  }, [hist, backendBars, openHr, closeHr, peakStart, peakEnd]);

  const peakBar = bars.reduce((b, cur) => (cur.pct > b.pct ? cur : b), bars[0] || { hour: peakStart, pct: 0 });
  const lowOpenBars = bars.filter((b) => b.hour >= openHr && b.hour < closeHr && b.pct > 0);
  const lowBar = lowOpenBars.reduce((b, cur) => (cur.pct < b.pct ? cur : b), lowOpenBars[0] || { hour: openHr, pct: 0 });

  return (
    <InteractiveNode
      cardId={card?.card_id || 'peak_low_windows'}
      title={card?.title || 'Peak & Low Windows'}
      icon={<IconPeakWindows size={13} />}
      live={false}
      onCiteCard={onCiteCard}
      deepMetrics={[
        { label: 'Hours', val: `${String(openHr).padStart(2, '0')}:00-${String(closeHr).padStart(2, '0')}:00` },
        { label: 'Peak Hour', val: `${String(peakBar.hour).padStart(2, '0')}:00 (${peakBar.pct}%)` },
        { label: 'Low Open', val: `${String(lowBar.hour).padStart(2, '0')}:00 (${lowBar.pct}%)` },
        { label: 'Now Local', val: `${String(localHr).padStart(2, '0')}:00` },
      ]}
      aiInsight={
        card?.ai_synthesis ||
        card?.summary ||
        `Primary demand peaks around ${String(peakBar.hour).padStart(2, '0')}:00 (${peakBar.pct}% occupancy), while opening/low-friction replenishment occurs near ${String(lowBar.hour).padStart(2, '0')}:00.`
      }
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
        <span style={{ fontFamily: mono, fontSize: '10px', color: '#e4e4e7', fontWeight: '600' }}>
          PEAK {String(peakBar.hour).padStart(2, '0')}:00 <span style={{ color: '#10b981' }}>({peakBar.pct}%)</span>
        </span>
        <span style={{ fontFamily: mono, fontSize: '9.5px', color: '#71717a' }}>
          {curveProvenance === 'MEASURED' ? 'MEASURED' : 'MODELED'} · {String(openHr).padStart(2, '0')}:00–{String(closeHr).padStart(2, '0')}:00
        </span>
      </div>

      <div style={{ display: 'flex', alignItems: 'flex-end', gap: '3px', height: '48px' }}>
        {bars.map((b) => {
          const isNow = b.hour === localHr;
          const isPeak = b.hour === peakBar.hour;
          return (
            <div
              key={b.hour}
              title={`${String(b.hour).padStart(2, '0')}:00 — ${b.pct}% occupancy`}
              style={{
                flex: 1,
                height: `${Math.max(10, b.pct)}%`,
                borderRadius: '2px 2px 0 0',
                background: isNow ? '#10b981' : isPeak ? '#ffffff' : 'rgba(255,255,255,0.16)',
                boxShadow: isNow ? '0 0 8px rgba(16,185,129,0.65)' : 'none',
              }}
            />
          );
        })}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '5px', fontFamily: mono, fontSize: '8px', color: '#52525b' }}>
        <span>{String(bars[0]?.hour ?? 6).padStart(2, '0')}:00</span>
        <span style={{ color: '#10b981' }}>NOW {String(localHr).padStart(2, '0')}:00</span>
        <span>{String(bars[bars.length - 1]?.hour ?? 22).padStart(2, '0')}:00</span>
      </div>
    </InteractiveNode>
  );
};

/* --- CARD 6: STRATEGIC PLAYBOOK & COMMERCIAL ACTIONS --- */
const StrategicPlaybookCard = ({ card, ctx, onCiteCard }) => {
  const [checkedMap, setCheckedMap] = useState({});
  const [copiedBrief, setCopiedBrief] = useState(false);

  const db = card?.data_breakdown || {};
  const vs = card?.visual_spec || {};
  const isOpenNow =
    typeof db.is_open_now === 'boolean'
      ? db.is_open_now
      : typeof vs.is_open_now === 'boolean'
      ? vs.is_open_now
      : !String(ctx.operatingPhase || '').toUpperCase().includes('CLOSED');
  const activeSignals = Array.isArray(vs.active_signals)
    ? vs.active_signals
    : Array.isArray(db.active_signals)
    ? db.active_signals
    : [];
  const localHourLabel =
    typeof db.local_hour === 'number' ? `${String(db.local_hour).padStart(2, '0')}:00` : null;
  const phaseLabel = String(db.realtime_phase || vs.realtime_phase || ctx.operatingPhase || '').replace(/_/g, ' ');
  const waText = ctx.commercialActions?.morning_floor_brief_whatsapp?.whatsapp_ready_text || '';

  const urgencyColor = (u) => {
    switch (String(u || '').toUpperCase()) {
      case 'CRITICAL': return '#f87171';
      case 'NOW': return '#10b981';
      case 'HIGH': return '#f59e0b';
      case 'PRE-OPEN': return '#38bdf8';
      default: return '#a1a1aa';
    }
  };

  const stepCandidates = Array.isArray(vs.steps) && vs.steps.length > 0
    ? vs.steps
    : Array.isArray(db.steps) && db.steps.length > 0
    ? db.steps
    : Array.isArray(card?.actions) && card.actions.length > 0
    ? card.actions
    : Array.isArray(ctx.commercialActions) && ctx.commercialActions.length > 0
    ? ctx.commercialActions
    : ctx.commercialActions && typeof ctx.commercialActions === 'object'
    ? Object.entries(ctx.commercialActions)
        .filter(([, v]) => v && (typeof v === 'string' || typeof v === 'object'))
        .map(([k, v]) =>
          typeof v === 'string'
            ? { id: k, title: v, urgency: 'HIGH', category: k.replace(/_/g, ' ').toUpperCase() }
            : {
                id: v.id || k,
                title: v.title || v.action || v.directive || v.headline || v.recommendation || v.summary || v.message || '',
                urgency: String(v.urgency || v.priority || 'HIGH').toUpperCase(),
                trigger: v.trigger || '',
                impact: v.impact || v.expected_impact || v.metric_target || v.category || k.replace(/_/g, ' ').toUpperCase(),
              }
        )
        .filter((item) => Boolean(item.title))
    : [];

  const actions = stepCandidates.slice(0, 4).map((a, idx) => {
    if (typeof a === 'string') {
      return { id: `act-${idx}`, title: a, urgency: 'HIGH', trigger: '', impact: 'LIVE' };
    }
    const rawUrg = a.urgency ? String(a.urgency).toUpperCase() : '';
    const fallbackPri = typeof a.priority === 'string' ? a.priority.toUpperCase() : '';
    return {
      id: a.id || `act-${idx}`,
      title: a.title || a.action || a.directive || a.headline || a.recommendation || a.step || a.summary || '',
      urgency: rawUrg || fallbackPri || 'HIGH',
      trigger: a.trigger ? String(a.trigger) : '',
      impact: String(a.impact || a.expected_impact || a.metric_target || a.category || '').replace(/_/g, ' '),
    };
  }).filter((item) => Boolean(item.title));

  const doneCount = Object.values(checkedMap).filter(Boolean).length;
  const congVal = typeof db.congestion_ratio === 'number' ? `${db.congestion_ratio.toFixed(2)}x` : null;
  const incVal = typeof db.tomtom_incidents_count === 'number' ? db.tomtom_incidents_count : 0;
  const fxVal = typeof db.fx_spread_pct === 'number' ? `${db.fx_spread_pct > 0 ? '+' : ''}${db.fx_spread_pct.toFixed(1)}%` : '0.0%';

  const handleCopyBrief = (e) => {
    e.stopPropagation();
    if (!waText) return;
    try {
      navigator.clipboard?.writeText(waText);
      setCopiedBrief(true);
      setTimeout(() => setCopiedBrief(false), 1800);
    } catch (_) {}
  };

  return (
    <InteractiveNode
      cardId={card?.card_id || 'strategic_playbook'}
      title={card?.title || (isOpenNow ? 'Live Trading Playbook' : 'Pre-Open Prep Playbook')}
      icon={<IconPlaybook size={13} />}
      live={isOpenNow}
      headerRight={
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {waText && (
            <button
              type="button"
              onClick={handleCopyBrief}
              style={{
                fontFamily: mono,
                fontSize: '8.5px',
                padding: '2px 6px',
                borderRadius: '4px',
                background: copiedBrief ? 'rgba(16, 185, 129, 0.2)' : 'rgba(255,255,255,0.05)',
                border: copiedBrief ? '1px solid rgba(16, 185, 129, 0.45)' : '1px solid rgba(255,255,255,0.12)',
                color: copiedBrief ? '#10b981' : '#d4d4d8',
                cursor: 'pointer',
              }}
            >
              {copiedBrief ? 'COPIED' : 'COPY BRIEF'}
            </button>
          )}
          {actions.length > 0 && (
            <span style={{ fontFamily: mono, fontSize: '9px', color: '#10b981', fontWeight: '700' }}>
              {doneCount}/{actions.length}
            </span>
          )}
        </div>
      }
      onCiteCard={onCiteCard}
      deepMetrics={[
        { label: 'Clock', val: localHourLabel || phaseLabel.slice(0, 12) },
        { label: 'State', val: isOpenNow ? 'LIVE OPEN' : (typeof db.hours_until_open === 'number' ? `CLOSED · ${db.hours_until_open === 0 ? '<1h' : `~${db.hours_until_open}h`}` : 'CLOSED') },
        { label: 'Traffic', val: congVal ? `${congVal} · ${incVal} inc` : 'UNVERIFIED' },
        { label: 'FX / Cov', val: `${fxVal} · ${Math.round(db.live_price_coverage_pct ?? ctx.priceCoveragePct)}%` },
      ]}
      aiInsight={
        card?.ai_synthesis ||
        card?.summary ||
        ctx.scanData?.deep_analysis_ui?.macro_thesis?.slice(0, 220) ||
        'Prioritized operator directives synthesized directly from live clock phase, traffic incidents, weather, pulse, and clearing prices.'
      }
    >
      {(card?.subtitle || activeSignals.length > 0) && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', marginBottom: '8px' }}>
          {card?.subtitle && (
            <div style={{ fontFamily: mono, fontSize: '9.5px', color: isOpenNow ? '#a7f3d0' : '#bae6fd', letterSpacing: '0.02em' }}>
              {card.subtitle}
            </div>
          )}
          {activeSignals.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
              {activeSignals.slice(0, 4).map((sig, i) => (
                <span
                  key={`${sig}-${i}`}
                  style={{
                    fontFamily: mono,
                    fontSize: '8px',
                    padding: '2px 5px',
                    borderRadius: '3px',
                    background: 'rgba(255,255,255,0.04)',
                    border: '1px solid rgba(255,255,255,0.09)',
                    color: '#a1a1aa',
                  }}
                >
                  {String(sig)}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
        {actions.length > 0 ? (
          actions.map((act) => {
            const isDone = Boolean(checkedMap[act.id]);
            const uColor = urgencyColor(act.urgency);
            return (
              <div
                key={act.id}
                onClick={() => setCheckedMap((prev) => ({ ...prev, [act.id]: !prev[act.id] }))}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '9px',
                  padding: '8px 10px',
                  borderRadius: '6px',
                  background: isDone ? 'rgba(2, 44, 22, 0.25)' : '#090b0a',
                  border: isDone ? '1px solid rgba(16, 185, 129, 0.35)' : '1px solid rgba(255,255,255,0.06)',
                  cursor: 'pointer',
                  transition: 'all 0.18s ease',
                }}
              >
                <div
                  style={{
                    width: '14px',
                    height: '14px',
                    borderRadius: '3px',
                    marginTop: '2px',
                    flexShrink: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: isDone ? '#10b981' : 'transparent',
                    border: isDone ? '1px solid #10b981' : '1px solid rgba(255,255,255,0.25)',
                  }}
                >
                  {isDone && (
                    <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="#000" strokeWidth="3.2">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  )}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: '11.5px',
                      fontWeight: '600',
                      color: isDone ? '#a1a1aa' : '#f4f4f5',
                      textDecoration: isDone ? 'line-through' : 'none',
                      lineHeight: '1.4',
                    }}
                  >
                    {act.title}
                  </div>
                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center', marginTop: '4px', flexWrap: 'wrap' }}>
                    <span style={{ fontFamily: mono, fontSize: '8.5px', color: uColor, fontWeight: '700', letterSpacing: '0.05em' }}>
                      [{act.urgency}]
                    </span>
                    {act.trigger && (
                      <span
                        style={{
                          fontFamily: mono,
                          fontSize: '8.5px',
                          color: '#d4d4d8',
                          padding: '1px 5px',
                          borderRadius: '3px',
                          background: 'rgba(255,255,255,0.06)',
                        }}
                      >
                        {act.trigger}
                      </span>
                    )}
                    {act.impact && (
                      <span style={{ fontFamily: mono, fontSize: '8.5px', color: '#71717a' }}>
                        {String(act.impact).slice(0, 32)}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          <div style={{ fontSize: '11.5px', color: '#a1a1aa', lineHeight: '1.5' }}>
            {card?.headline || card?.summary || 'Corridor telemetry locked. Expand synthesis for execution protocol.'}
          </div>
        )}
      </div>
    </InteractiveNode>
  );
};

/* --- ADAPTIVE RENDERER FOR ALL OTHER ORCHESTRATED BACKEND CARDS --- */
const AdaptiveTelemetryCard = ({ card, ctx, fmt, onCiteCard }) => {
  const cId = String(card?.card_id || card?.type || 'adaptive_card');
  const sectors = ctx.pricing.sector_breakdown || [];
  const cap = ctx.capacity;
  const dio = ctx.liveDet.treasury_float_metrics?.days_inventory_outstanding_dio;

  if (cId.includes('price') || cId.includes('sector') || cId.includes('commodity')) {
    return (
      <InteractiveNode
        cardId={cId}
        title={card?.title || 'Street Price Matrix'}
        icon={<IconPulseLayer size={13} />}
        live={Boolean(ctx.pricing.is_price_empirically_verified)}
        onCiteCard={onCiteCard}
        deepMetrics={[
          { label: 'Clearing', val: fmt(ctx.pricing.price || 0, false) },
          { label: 'Live Cov.', val: `${ctx.priceCoveragePct}%` },
          { label: 'Listings', val: String(ctx.pricing.verified_data_points || 0) },
          { label: 'PPP Ratio', val: ctx.pricing.world_bank_ppp_price_level_ratio != null ? String(ctx.pricing.world_bank_ppp_price_level_ratio) : 'LIVE' },
        ]}
        aiInsight={
          card?.ai_synthesis ||
          card?.summary ||
          `Harmonic street clearing price locked at ${fmt(ctx.pricing.price || 0, false)} across ${ctx.pricing.verified_data_points || 0} live merchant listings.`
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {sectors.slice(0, 4).map((s, idx) => (
            <div
              key={`${s.sector_name}-${idx}`}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingBottom: idx === Math.min(3, sectors.length - 1) ? 0 : '6px',
                borderBottom: idx === Math.min(3, sectors.length - 1) ? 'none' : '1px dashed rgba(255,255,255,0.06)',
              }}
            >
              <div style={{ minWidth: 0, paddingRight: '8px' }}>
                <div style={{ fontSize: '11px', color: '#e4e4e7', fontWeight: '500', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {s.sector_name}
                </div>
                <div style={{ fontFamily: mono, fontSize: '8.5px', color: s.is_empirically_verified ? '#10b981' : '#71717a' }}>
                  {s.is_empirically_verified ? `LIVE · ${s.verified_nodes} pts` : 'BENCHMARK'}
                </div>
              </div>
              <div style={{ fontFamily: mono, fontSize: '12px', fontWeight: '700', color: '#ffffff', flexShrink: 0 }}>
                {fmt(s.median_clearing_price_local || 0, false)}
              </div>
            </div>
          ))}
        </div>
      </InteractiveNode>
    );
  }

  const cardKpis = Array.isArray(card?.kpis)
    ? card.kpis
    : Array.isArray(card?.metrics)
    ? card.metrics
    : [
        { label: 'Event Pulse', val: `${ctx.tempMob.live_event_pulse_multiplier || 1.0}x` },
        { label: 'Congestion', val: `${Number(ctx.rawCrowd.live_perimeter_congestion_ratio || 1.0).toFixed(2)}x` },
        { label: 'DIO Runway', val: dio != null ? `${dio}d` : '—' },
        { label: 'Stock Cap', val: formatCompactNumber(cap.median_verified_physical_stock || 0) },
      ];

  const normalizedMetrics = cardKpis.slice(0, 4).map((m) => ({
    label: String(m.label || m.name || m.key || 'METRIC').slice(0, 14),
    val: String(m.val ?? m.value ?? m.formatted ?? '—'),
  }));

  return (
    <InteractiveNode
      cardId={cId}
      title={card?.title || cId.replace(/_/g, ' ')}
      icon={<IconPulseLayer size={13} />}
      live={Boolean(card?.is_live)}
      onCiteCard={onCiteCard}
      deepMetrics={normalizedMetrics}
      aiInsight={card?.ai_synthesis || card?.summary || card?.narrative || card?.subtitle || 'Real-time physical telemetry synthesized from verified corridor sensors.'}
    >
      {card?.headline && (
        <div style={{ fontFamily: mono, fontSize: '16px', fontWeight: '700', color: '#ffffff', letterSpacing: '-0.02em', marginBottom: '6px' }}>
          {card.headline}
        </div>
      )}
      {(card?.subtitle || card?.summary) && (
        <div style={{ fontSize: '11.5px', color: '#a1a1aa', lineHeight: '1.5', marginBottom: '10px' }}>
          {String(card.subtitle || card.summary).slice(0, 160)}
        </div>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '6px' }}>
        {normalizedMetrics.slice(0, 4).map((m, i) => (
          <div key={i} style={{ background: '#090b0a', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '6px', padding: '7px 9px' }}>
            <div style={{ fontFamily: mono, fontSize: '8px', color: '#71717a', textTransform: 'uppercase' }}>{m.label}</div>
            <div style={{ fontFamily: mono, fontSize: '11.5px', color: '#f4f4f5', fontWeight: '650', marginTop: '2px' }}>{m.val}</div>
          </div>
        ))}
      </div>
    </InteractiveNode>
  );
};

/* ============================================================================
   5. REALITY DELTA RIBBON & LIVING CITATIONS / LIVING BRIEF DRAWER
   ============================================================================ */
const RealityDeltaRibbon = ({ realityDelta }) => {
  const [open, setOpen] = useState(false);
  if (!realityDelta) return null;

  const maxPct = Number(
    realityDelta.max_delta_pct ??
      realityDelta.max_reality_delta_pct ??
      realityDelta.headline_delta_pct ??
      0
  );
  const drivers = Array.isArray(realityDelta.drivers)
    ? realityDelta.drivers
    : Array.isArray(realityDelta.divergences)
    ? realityDelta.divergences
    : Array.isArray(realityDelta.items)
    ? realityDelta.items
    : [];

  return (
    <div
      style={{
        background: 'rgba(2, 44, 22, 0.28)',
        border: '1px solid rgba(16, 185, 129, 0.32)',
        borderRadius: '8px',
        overflow: 'hidden',
      }}
    >
      <button
        type="button"
        onClick={() => setOpen(!open)}
        style={{
          width: '100%',
          background: 'transparent',
          border: 'none',
          padding: '9px 12px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '8px',
          cursor: 'pointer',
          color: '#ecfdf5',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '7px', minWidth: 0 }}>
          <IconDeltaTriangle size={13} />
          <span style={{ fontFamily: mono, fontSize: '9.5px', fontWeight: '700', letterSpacing: '0.07em', color: '#a7f3d0' }}>
            REALITY DELTA
          </span>
          {realityDelta.headline && (
            <span style={{ fontSize: '11px', color: '#d4d4d8', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {realityDelta.headline}
            </span>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
          <span style={{ fontFamily: mono, fontSize: '11px', fontWeight: '700', color: '#10b981' }}>
            {maxPct > 0 ? `${maxPct.toFixed(1)}%` : 'VERIFIED'}
          </span>
          <svg
            width="11"
            height="11"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#a7f3d0"
            strokeWidth="2"
            style={{ transform: open ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s' }}
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </div>
      </button>

      {open && (
        <div style={{ padding: '0 12px 11px 12px', borderTop: '1px solid rgba(16, 185, 129, 0.16)', display: 'flex', flexDirection: 'column', gap: '7px' }}>
          {realityDelta.summary && (
            <div style={{ fontSize: '11.5px', color: '#d4d4d8', lineHeight: '1.5', paddingTop: '8px' }}>
              {realityDelta.summary}
            </div>
          )}
          {drivers.slice(0, 3).map((d, idx) => (
            <div
              key={idx}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '8px',
                background: 'rgba(0,0,0,0.35)',
                border: '1px solid rgba(255,255,255,0.06)',
                borderRadius: '5px',
                padding: '6px 8px',
                fontFamily: mono,
                fontSize: '9.5px',
              }}
            >
              <span style={{ color: '#e4e4e7' }}>{d.label || d.metric || d.title || `Signal ${idx + 1}`}</span>
              <span style={{ color: '#10b981', fontWeight: '700' }}>
                {d.delta_pct != null ? `${Number(d.delta_pct) >= 0 ? '+' : ''}${Number(d.delta_pct).toFixed(1)}%` : (d.delta || d.value || 'LIVE')}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const LivingCitationDrawer = ({
  isOpen,
  onClose,
  citation,
  isMinting,
  errorMsg,
  livingDelta,
  isRefreshingLive,
  onRefreshLivingDelta,
}) => {
  const [formatTab, setFormatTab] = useState('footnote');
  const [copiedKey, setCopiedKey] = useState('');
  const [pngStatus, setPngStatus] = useState('idle');
  const [pngError, setPngError] = useState('');
  const [pngPreviewErr, setPngPreviewErr] = useState(false);

  if (!isOpen) return null;

  const formats = citation?.formats || citation?.citations || {};
  const refId = citation?.ref_id || citation?.id || '';
  const shaHash = citation?.sha256 || citation?.integrity_hash || '';
  const verifyUrl = formats.verify_url || citation?.verify_url || (refId ? `${API_BASE}/api/v1/ref/${refId}` : '');
  const svgEmbedUrl = formats.embed_svg_url || citation?.embed_svg_url || (refId ? `${API_BASE}/api/v1/embed/${refId}.svg` : '');
  const pngEmbedUrl = formats.embed_png_url || citation?.embed_png_url || (refId ? `${API_BASE}/api/v1/embed/${refId}.png` : '');
  const pngFetchUrl = refId ? `${API_BASE}/api/v1/embed/${refId}.png` : pngEmbedUrl;
  const emailHtmlSnippet =
    formats.email_html_embed ||
    (pngEmbedUrl && verifyUrl
      ? `<a href="${verifyUrl}" style="text-decoration:none;"><img src="${pngEmbedUrl}" width="600" alt="1ntegr Live Telemetry ${refId}" style="width:100%;max-width:600px;border-radius:14px;display:block;border:0;" /></a>`
      : '');

  const formatMap = {
    footnote: formats.executive_footnote || formats.footnote || citation?.executive_footnote || verifyUrl,
    apa: formats.apa || citation?.apa || verifyUrl,
    mla: formats.mla || citation?.mla || verifyUrl,
    bibtex: formats.bibtex || citation?.bibtex || verifyUrl,
    png: emailHtmlSnippet || pngEmbedUrl,
    svg: svgEmbedUrl ? `<img src="${svgEmbedUrl}" alt="1ntegr Living Citation ${refId}" />` : '',
  };

  const activeText = formatMap[formatTab] || verifyUrl || 'Generating immutable citation...';

  const downloadPng = async (allowUnverified = false) => {
    if (!pngFetchUrl) return;
    setPngStatus('downloading');
    setPngError('');
    try {
      const target = allowUnverified ? `${pngFetchUrl}?allow_unverified=true` : pngFetchUrl;
      const res = await fetch(target);
      if (!res.ok) {
        if (res.status === 422) {
          setPngStatus('blocked');
          setPngError('Send-gate blocked (422): snapshot has zero/unverified live price listings.');
          return;
        }
        throw new Error(`HTTP ${res.status}`);
      }
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = `1ntegr-citation-${refId || 'card'}${allowUnverified ? '-draft' : ''}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(objUrl), 2500);
      setPngStatus('done');
      setTimeout(() => setPngStatus('idle'), 1800);
    } catch (err) {
      setPngStatus('error');
      setPngError(err?.message || 'Could not download PNG card.');
    }
  };

  const copyText = (key, text) => {
    if (!text) return;
    try {
      navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(''), 1800);
    } catch {
      // ignore clipboard restriction
    }
  };

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 80,
        background: 'rgba(0, 0, 0, 0.82)',
        backdropFilter: 'blur(10px)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'flex-end',
        padding: '14px',
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'relative',
          background: '#050706',
          border: '1px solid rgba(255,255,255,0.14)',
          borderRadius: '11px',
          padding: '16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
          maxHeight: '86%',
          overflowY: 'auto',
          boxShadow: '0 24px 60px rgba(0,0,0,0.9)',
        }}
      >
        <CornerReticles color="rgba(16, 185, 129, 0.6)" size={7} />

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
            <IconCiteSeal size={14} />
            <span style={{ fontFamily: mono, fontSize: '10.5px', fontWeight: '700', color: '#ffffff', letterSpacing: '0.07em' }}>
              LIVING CITATION &amp; BRIEF VERIFIER
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'rgba(255,255,255,0.05)',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: '5px',
              color: '#d4d4d8',
              fontSize: '11px',
              padding: '3px 8px',
              cursor: 'pointer',
              fontFamily: mono,
            }}
          >
            CLOSE
          </button>
        </div>

        {isMinting ? (
          <div style={{ fontFamily: mono, fontSize: '11px', color: '#10b981', padding: '18px 0', textAlign: 'center' }}>
            HASHING SNAPSHOT &amp; MINTING SHA-256 LIVING CITATION...
          </div>
        ) : errorMsg ? (
          <div style={{ fontFamily: mono, fontSize: '11px', color: '#d4d4d8', background: 'rgba(255,255,255,0.04)', padding: '10px 12px', borderRadius: '6px' }}>
            {errorMsg}
          </div>
        ) : (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', background: '#090c0b', border: '1px solid rgba(16,185,129,0.28)', borderRadius: '6px', padding: '8px 10px' }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontFamily: mono, fontSize: '9px', color: '#10b981', fontWeight: '700' }}>
                  REF // {refId || 'VERIFIED'}
                </div>
                {shaHash && (
                  <div style={{ fontFamily: mono, fontSize: '8.5px', color: '#71717a', marginTop: '2px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    SHA-256: {shaHash}
                  </div>
                )}
              </div>
              {verifyUrl && (
                <button
                  type="button"
                  onClick={() => copyText('link', verifyUrl)}
                  style={{
                    background: '#ffffff',
                    color: '#000000',
                    border: 'none',
                    borderRadius: '4px',
                    padding: '4px 8px',
                    fontFamily: mono,
                    fontSize: '9px',
                    fontWeight: '700',
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                >
                  {copiedKey === 'link' ? 'COPIED' : 'COPY LINK'}
                </button>
              )}
            </div>

            <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
              {[
                { id: 'footnote', label: 'Footnote' },
                { id: 'apa', label: 'APA' },
                { id: 'mla', label: 'MLA' },
                { id: 'bibtex', label: 'BibTeX' },
                { id: 'png', label: 'PNG Card' },
                { id: 'svg', label: 'SVG Embed' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setFormatTab(tab.id);
                    if (tab.id === 'png') setPngPreviewErr(false);
                  }}
                  style={{
                    background: formatTab === tab.id ? '#ffffff' : 'rgba(255,255,255,0.04)',
                    color: formatTab === tab.id ? '#000000' : '#a1a1aa',
                    border: '1px solid rgba(255,255,255,0.08)',
                    borderRadius: '4px',
                    padding: '4px 8px',
                    fontFamily: mono,
                    fontSize: '9px',
                    fontWeight: '700',
                    cursor: 'pointer',
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {formatTab === 'png' && pngFetchUrl && (
              <div style={{ background: '#020403', border: '1px solid rgba(16,185,129,0.22)', borderRadius: '7px', overflow: 'hidden' }}>
                {!pngPreviewErr ? (
                  <img
                    src={pngFetchUrl}
                    alt={`1ntegr Citation Card ${refId}`}
                    onError={() => setPngPreviewErr(true)}
                    style={{ width: '100%', display: 'block', aspectRatio: '1200 / 620', objectFit: 'cover' }}
                  />
                ) : (
                  <div style={{ padding: '14px', fontFamily: mono, fontSize: '9.5px', color: '#f59e0b', textAlign: 'center', lineHeight: '1.5' }}>
                    EMAIL SEND-GATE ACTIVE (422) // Unverified or zero-price snapshot blocked from production email PNG.
                  </div>
                )}
              </div>
            )}

            <div
              style={{
                background: '#090b0a',
                border: '1px solid rgba(255,255,255,0.07)',
                borderRadius: '6px',
                padding: '10px',
                fontFamily: mono,
                fontSize: '10px',
                color: '#d4d4d8',
                lineHeight: '1.55',
                wordBreak: 'break-word',
              }}
            >
              {activeText}
            </div>

            {pngError && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.35)', borderRadius: '6px', padding: '7px 10px', fontFamily: mono, fontSize: '9px', color: '#fbbf24' }}>
                <span>{pngError}</span>
                {pngStatus === 'blocked' && (
                  <button
                    type="button"
                    onClick={() => downloadPng(true)}
                    style={{ background: 'transparent', color: '#fde68a', border: '1px solid rgba(245,158,11,0.45)', borderRadius: '4px', padding: '2px 7px', fontFamily: mono, fontSize: '8.5px', fontWeight: '700', cursor: 'pointer' }}
                  >
                    DOWNLOAD DRAFT PNG
                  </button>
                )}
              </div>
            )}

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => copyText('body', activeText)}
                style={{
                  flex: '1 1 120px',
                  background: '#ffffff',
                  color: '#000000',
                  border: 'none',
                  borderRadius: '6px',
                  padding: '8px 12px',
                  fontFamily: mono,
                  fontSize: '10px',
                  fontWeight: '700',
                  cursor: 'pointer',
                }}
              >
                {copiedKey === 'body' ? 'COPIED TO CLIPBOARD' : (formatTab === 'png' ? 'COPY EMAIL HTML' : `COPY ${formatTab.toUpperCase()}`)}
              </button>

              {pngFetchUrl && (
                <button
                  type="button"
                  disabled={pngStatus === 'downloading'}
                  onClick={() => downloadPng(false)}
                  style={{
                    flex: '1 1 120px',
                    background: 'rgba(255,255,255,0.06)',
                    color: '#f3f7f5',
                    border: '1px solid rgba(255,255,255,0.18)',
                    borderRadius: '6px',
                    padding: '8px 12px',
                    fontFamily: mono,
                    fontSize: '10px',
                    fontWeight: '700',
                    cursor: pngStatus === 'downloading' ? 'wait' : 'pointer',
                  }}
                >
                  {pngStatus === 'downloading' ? 'RENDERING...' : pngStatus === 'done' ? 'PNG SAVED' : 'DOWNLOAD PNG'}
                </button>
              )}

              {refId && (
                <button
                  type="button"
                  disabled={isRefreshingLive}
                  onClick={() => onRefreshLivingDelta(refId)}
                  style={{
                    flex: 1,
                    background: 'rgba(2, 44, 22, 0.55)',
                    color: '#a7f3d0',
                    border: '1px solid rgba(16, 185, 129, 0.45)',
                    borderRadius: '6px',
                    padding: '8px 12px',
                    fontFamily: mono,
                    fontSize: '10px',
                    fontWeight: '700',
                    cursor: isRefreshingLive ? 'wait' : 'pointer',
                  }}
                >
                  {isRefreshingLive ? 'RE-SCANNING...' : 'VERIFY LIVE DELTA'}
                </button>
              )}
            </div>

            {livingDelta && (
              <div style={{ background: 'rgba(2, 44, 22, 0.25)', border: '1px solid rgba(16, 185, 129, 0.35)', borderRadius: '6px', padding: '10px', fontFamily: mono, fontSize: '9.5px', color: '#d4d4d8', lineHeight: '1.5' }}>
                <div style={{ color: '#10b981', fontWeight: '700', marginBottom: '4px' }}>
                  LIVING BRIEF DELTA // FROZEN VS. LIVE NOW
                </div>
                {livingDelta.error
                  ? livingDelta.error
                  : livingDelta.summary || JSON.stringify(livingDelta).slice(0, 220)}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
   6. MAIN DATA OVERVIEW TAB — DYNAMIC 6-CARD ORCHESTRATION
   ============================================================================ */
export default function DataOverviewTab({ scanData, searchQuery, contextHub, activeTourNode }) {
  const fin = scanData?.financial_metrics || {};
  const localCurrency = String(fin.local_currency || fin.pricing_matrix?.currency || 'USD').toUpperCase();
  const fxRate = Number(fin.forex_telemetry?.effective_rate || fin.forex_telemetry?.official_spot_rate || 1);

  const [currencyMode, setCurrencyMode] = useState(localCurrency === 'USD' ? 'USD' : 'LOCAL');

  // Living Citation Drawer State
  const [citeDrawerOpen, setCiteDrawerOpen] = useState(false);
  const [citationData, setCitationData] = useState(null);
  const [isMintingCite, setIsMintingCite] = useState(false);
  const [citeError, setCiteError] = useState('');
  const [livingDelta, setLivingDelta] = useState(null);
  const [isRefreshingLive, setIsRefreshingLive] = useState(false);

  useEffect(() => {
    setCurrencyMode(localCurrency === 'USD' ? 'USD' : 'LOCAL');
  }, [localCurrency]);

  const planetPhys = scanData?.temporal_context?.planetary_physics || {};
  const tempMob = scanData?.temporal_context?.mobile_device_telemetry || {};
  const liveDet = fin.live_deterministic || {};
  const mlProj = fin.ml_projected || {};
  const pricing = fin.pricing_matrix || {};
  const forex = fin.forex_telemetry || {};
  const rawCrowd = scanData?.physical_funnel?.raw_physical_telemetry || {};
  const gateway = scanData?.digital_gateway || {};
  const capacity = scanData?.zonal_capacity || {};
  const empScope = scanData?.structural_ground_truth?.empirical_scope || {};
  const historical7d = scanData?.historical_metrics?.trailing_7d_chart || [];
  const realityDelta = scanData?.reality_delta || null;
  const commercialActions = scanData?.commercial_actions || [];
  const routingMeta = scanData?.card_routing_meta || {};

  const localTimeStr = useLocationClock(planetPhys.iana_timezone, planetPhys.local_hour);
  const isOpenNow = liveDet.is_currently_open !== false;
  const operatingPhase = String(
    liveDet.realtime_market_phase || liveDet.market_operating_state || tempMob.market_operating_state || 'ACTIVE_TRADING'
  ).replace(/_/g, ' ');
  const priceCoveragePct = Number(pricing.live_data_coverage_pct || 0);

  const volMult = activeTourNode && activeTourNode.volMultiplier ? Number(activeTourNode.volMultiplier) : 1;
  const legacyDailyVolume = Number(fin.daily_volume || 0) * volMult;

  const fmt = (amountLocal, compact = false) =>
    formatMoney(Number(amountLocal || 0) * volMult, currencyMode, localCurrency, fxRate, compact);

  const sharedCtx = {
    scanData,
    liveDet,
    mlProj,
    pricing,
    forex,
    tempMob,
    planetPhys,
    rawCrowd,
    gateway,
    capacity,
    empScope,
    historical7d,
    commercialActions,
    operatingPhase,
    priceCoveragePct,
    legacyDailyVolume,
  };

  // Resolve exact 6-card order from backend `dynamic_cards`, falling back to canonical 6-card suite
  const orderedCards = useMemo(() => {
    const backendCards = Array.isArray(scanData?.dynamic_cards) ? scanData.dynamic_cards : [];
    if (backendCards.length > 0) {
      return backendCards.slice(0, 6).map((c, idx) => ({
        ...c,
        card_id: String(c.card_id || c.id || c.type || `card_${idx}`),
      }));
    }
    return [
      { card_id: 'macro_velocity_hero', title: 'Capital Velocity' },
      { card_id: 'seven_day_ledger', title: '7-Day Cashflow Ledger' },
      { card_id: 'live_active_buyers', title: 'Live Active Buyers' },
      { card_id: 'flow_channel_split', title: 'Flow & Settlement Split' },
      { card_id: 'peak_low_windows', title: 'Peak & Low Windows' },
      { card_id: 'strategic_playbook', title: 'Strategic Playbook' },
    ];
  }, [scanData]);

  const handleMintCitation = async (cardId = null) => {
    setCiteDrawerOpen(true);
    setIsMintingCite(true);
    setCiteError('');
    setLivingDelta(null);

    try {
      const res = await fetch(`${API_BASE}/api/v1/cite`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: searchQuery || contextHub || '1ntegr Corridor Scan',
          scan_payload: scanData || {},
          card_id: cardId,
          base_url: window.location.origin,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.detail || `Citation service returned HTTP ${res.status}`);
      setCitationData(data);
    } catch (err) {
      setCiteError(err?.message || 'Could not reach Living Citation endpoint.');
    } finally {
      setIsMintingCite(false);
    }
  };

  const handleRefreshLivingDelta = async (refId) => {
    setIsRefreshingLive(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/ref/${encodeURIComponent(refId)}?refresh_live=true`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.detail || `HTTP ${res.status}`);
      setLivingDelta(data?.living_delta || { summary: 'Live verification completed with zero divergence.' });
    } catch (err) {
      setLivingDelta({ error: err?.message || 'Live refresh unavailable.' });
    } finally {
      setIsRefreshingLive(false);
    }
  };

  const renderDynamicCard = (card, index) => {
    const id = String(card.card_id || '').toLowerCase();
    const commonProps = { card, ctx: sharedCtx, fmt, onCiteCard: handleMintCitation };

    let node = null;
    if (id.includes('velocity') || id.includes('macro_hero') || id === 'macro_velocity_hero') {
      node = <MacroVelocityHeroCard {...commonProps} />;
    } else if (id.includes('seven_day') || id.includes('ledger') || id.includes('historical')) {
      node = <SevenDayLedgerCard {...commonProps} />;
    } else if (id.includes('buyer') || id.includes('footfall') || id.includes('crowd')) {
      node = <LiveActiveBuyersCard {...commonProps} />;
    } else if (id.includes('flow') || id.includes('channel') || id.includes('settlement') || id.includes('fx')) {
      node = <FlowChannelSplitCard {...commonProps} />;
    } else if (id.includes('peak') || id.includes('window') || id.includes('hour') || id.includes('temporal')) {
      node = <PeakLowWindowsCard {...commonProps} />;
    } else if (id.includes('playbook') || id.includes('action') || id.includes('strategy')) {
      node = <StrategicPlaybookCard {...commonProps} />;
    } else {
      node = <AdaptiveTelemetryCard {...commonProps} />;
    }

    return (
      <div key={`${card.card_id}-${index}`} style={{ animation: `fadeInUp 0.35s ease-out ${index * 0.045}s backwards` }}>
        {node}
      </div>
    );
  };

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, background: '#000000', fontFamily: sans, position: 'relative' }}>
      {/* TOP TELEMETRY BAR: LOCAL TIME + LIVE BEACON + CURRENCY TOGGLE + CITE */}
      <div
        style={{
          padding: '14px 18px 10px 18px',
          borderBottom: '1px solid rgba(255,255,255,0.06)',
          display: 'flex',
          flexDirection: 'column',
          gap: '9px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '7px', minWidth: 0 }}>
            <span
              style={{
                width: '5px',
                height: '5px',
                borderRadius: '50%',
                background: isOpenNow ? '#10b981' : '#71717a',
                boxShadow: isOpenNow ? '0 0 8px rgba(16,185,129,0.85)' : 'none',
                animation: isOpenNow ? 'pulseLive 2s infinite' : 'none',
                flexShrink: 0,
              }}
            />
            <span
              style={{
                fontSize: '11px',
                fontWeight: '650',
                color: '#f4f4f5',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                letterSpacing: '-0.01em',
              }}
            >
              {contextHub || 'Corridor Telemetry'}
            </span>
          </div>

          <span
            style={{
              fontFamily: mono,
              fontSize: '8.5px',
              color: '#71717a',
              textTransform: 'uppercase',
              letterSpacing: '0.07em',
              flexShrink: 0,
            }}
          >
            {routingMeta.brief_id || routingMeta.brief_type || '6-CARD BRIEF'}
          </span>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          {/* Local Time + LIVE Indicator */}
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                background: '#080b0a',
                border: '1px solid rgba(255,255,255,0.09)',
                borderRadius: '6px',
                padding: '4px 8px',
                color: '#e4e4e7',
              }}
              title={planetPhys.iana_timezone ? `Local Time (${planetPhys.iana_timezone})` : 'Local Corridor Time'}
            >
              <IconLiveClock size={11} />
              <span style={{ fontFamily: mono, fontSize: '10.5px', fontWeight: '700' }}>{localTimeStr}</span>
              <span style={{ fontFamily: mono, fontSize: '8.5px', color: '#71717a' }}>LOCAL</span>
            </div>

            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                background: isOpenNow ? 'rgba(2, 44, 22, 0.65)' : 'rgba(255,255,255,0.04)',
                border: isOpenNow ? '1px solid rgba(16, 185, 129, 0.4)' : '1px solid rgba(255,255,255,0.1)',
                borderRadius: '6px',
                padding: '4px 8px',
              }}
            >
              <span
                style={{
                  width: '5px',
                  height: '5px',
                  borderRadius: '50%',
                  background: isOpenNow ? '#10b981' : '#a1a1aa',
                  animation: isOpenNow ? 'pulseLive 1.8s infinite' : 'none',
                }}
              />
              <span style={{ fontFamily: mono, fontSize: '9px', fontWeight: '700', color: isOpenNow ? '#10b981' : '#a1a1aa', letterSpacing: '0.06em', whiteSpace: 'nowrap' }}>
                {isOpenNow
                  ? 'LIVE'
                  : ({
                      CLOSED_PRE_OPEN: 'PRE-OPEN',
                      AFTER_HOURS_CLOSED: 'AFTER HOURS',
                      OPENING_RAMP: 'OPENING',
                      OPENING_HOUR: 'OPENING HR',
                      CLOSING_HOUR: 'CLOSING HR',
                    }[String(operatingPhase || '').toUpperCase().replace(/\s+/g, '_')] ||
                      String(operatingPhase || 'CLOSED').replace(/_/g, ' ').toUpperCase().slice(0, 16))}
              </span>
            </div>
          </div>

          {/* Right Controls: Currency Toggle + Cite Brief */}
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <button
              type="button"
              onClick={() => {
                if (localCurrency !== 'USD') {
                  setCurrencyMode((m) => (m === 'USD' ? 'LOCAL' : 'USD'));
                }
              }}
              title={localCurrency !== 'USD' ? `Switch between USD and ${localCurrency} (1 USD = ${fxRate.toLocaleString()} ${localCurrency})` : 'Currency: USD'}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                background: '#080b0a',
                border: '1px solid rgba(255,255,255,0.12)',
                borderRadius: '6px',
                padding: '4px 8px',
                color: '#f4f4f5',
                cursor: localCurrency !== 'USD' ? 'pointer' : 'default',
                fontFamily: mono,
                fontSize: '9.5px',
                fontWeight: '700',
              }}
            >
              <IconCurrencySwitch size={11} />
              <span style={{ color: currencyMode === 'LOCAL' && localCurrency !== 'USD' ? '#10b981' : '#ffffff' }}>
                {currencyMode === 'USD' ? 'USD' : localCurrency}
              </span>
              {localCurrency !== 'USD' && (
                <span style={{ color: '#52525b', fontSize: '8.5px' }}>
                  /{currencyMode === 'USD' ? localCurrency : 'USD'}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleMintCitation(null)}
              title="Mint SHA-256 Living Citation for this Brief"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                background: 'rgba(255,255,255,0.05)',
                border: '1px solid rgba(255,255,255,0.12)',
                borderRadius: '6px',
                padding: '4px 8px',
                color: '#e4e4e7',
                cursor: 'pointer',
                fontFamily: mono,
                fontSize: '9.5px',
                fontWeight: '700',
                transition: 'all 0.18s ease',
              }}
            >
              <IconCiteSeal size={11} />
              <span>CITE</span>
            </button>
          </div>
        </div>
      </div>

      {/* SCROLLABLE REALITY DELTA + DYNAMIC 6-CARD FEED */}
      <div
        className="sigma-panel-scroll"
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '12px 18px 28px 18px',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
        }}
      >
        <RealityDeltaRibbon realityDelta={realityDelta} />
        {orderedCards.map((card, idx) => renderDynamicCard(card, idx))}
      </div>

      {/* LIVING CITATION & LIVING BRIEF VERIFICATION DRAWER */}
      <LivingCitationDrawer
        isOpen={citeDrawerOpen}
        onClose={() => setCiteDrawerOpen(false)}
        citation={citationData}
        isMinting={isMintingCite}
        errorMsg={citeError}
        livingDelta={livingDelta}
        isRefreshingLive={isRefreshingLive}
        onRefreshLivingDelta={handleRefreshLivingDelta}
      />

      <style>{`
        @keyframes fadeInUp { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes pulseLive { 0% { opacity: 1; } 50% { opacity: 0.25; } 100% { opacity: 1; } }

        .sigma-panel-scroll { color-scheme: dark; }
        .sigma-panel-scroll::-webkit-scrollbar { width: 4px; }
        .sigma-panel-scroll::-webkit-scrollbar-track { background: transparent; }
        .sigma-panel-scroll::-webkit-scrollbar-button { display: none; width: 0; height: 0; }
        .sigma-panel-scroll::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.14); border-radius: 999px; }
        .sigma-panel-scroll::-webkit-scrollbar-thumb:hover { background: rgba(16,185,129,0.55); }

        @media (max-width: 768px) {
          .sigma-panel-scroll {
            padding: 10px 12px 24px 12px !important;
          }
        }
        @media (max-width: 480px) {
          .dot-deep-grid {
            grid-template-columns: repeat(2, 1fr) !important;
          }
        }
      `}</style>
    </div>
  );
}