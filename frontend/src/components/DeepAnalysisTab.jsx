import React, { useState, useMemo, useRef } from 'react';

const sans = "'Inter', 'SF Pro Display', -apple-system, BlinkMacSystemFont, sans-serif";
const mono = "'JetBrains Mono', 'Geist Mono', ui-monospace, SFMono-Regular, monospace";

/* ============================================================================
   1. SLEEK MODERNIST ARCHITECTURAL SVG ICONS & RETICLES
   ============================================================================ */
const CornerReticles = ({ color = 'rgba(255, 255, 255, 0.22)', size = 7 }) => (
  <>
    <span style={{ position: 'absolute', top: -1, left: -1, width: size, height: size, borderTop: `1.5px solid ${color}`, borderLeft: `1.5px solid ${color}`, pointerEvents: 'none' }} />
    <span style={{ position: 'absolute', top: -1, right: -1, width: size, height: size, borderTop: `1.5px solid ${color}`, borderRight: `1.5px solid ${color}`, pointerEvents: 'none' }} />
    <span style={{ position: 'absolute', bottom: -1, left: -1, width: size, height: size, borderBottom: `1.5px solid ${color}`, borderLeft: `1.5px solid ${color}`, pointerEvents: 'none' }} />
    <span style={{ position: 'absolute', bottom: -1, right: -1, width: size, height: size, borderBottom: `1.5px solid ${color}`, borderRight: `1.5px solid ${color}`, pointerEvents: 'none' }} />
  </>
);

const Icons = {
  volatility: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="square" strokeLinejoin="miter">
      <path d="M3 4V20H21" strokeOpacity="0.45" />
      <path d="M6.5 15L10.5 10.5L14 13.5L19.5 7.5" />
      <rect x="18.5" y="6.5" width="2" height="2" fill="#10b981" stroke="none" />
    </svg>
  ),
  ledger: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="square">
      <rect x="3.5" y="4" width="17" height="16" rx="1.5" />
      <line x1="3.5" y1="9" x2="20.5" y2="9" />
      <line x1="9.5" y1="9" x2="9.5" y2="20" strokeOpacity="0.45" />
    </svg>
  ),
  matrix: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="square">
      <rect x="3.5" y="3.5" width="7" height="7" />
      <rect x="13.5" y="3.5" width="7" height="7" strokeOpacity="0.55" />
      <rect x="13.5" y="13.5" width="7" height="7" />
      <rect x="3.5" y="13.5" width="7" height="7" strokeOpacity="0.55" />
    </svg>
  ),
  funnel: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="square" strokeLinejoin="miter">
      <path d="M3.5 4.5H20.5L14.2 12.2V19.5L9.8 17.5V12.2L3.5 4.5Z" />
    </svg>
  ),
  arbitrage: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="square">
      <path d="M2.5 13H6.5L9.5 6L13.5 18L16.5 11.5L18.5 13H21.5" />
    </svg>
  ),
  infra: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="square">
      <rect x="3" y="4" width="18" height="6.5" rx="1" />
      <rect x="3" y="13.5" width="18" height="6.5" rx="1" />
      <rect x="6.5" y="6.5" width="2" height="1.6" fill="currentColor" stroke="none" />
      <rect x="6.5" y="16" width="2" height="1.6" fill="currentColor" stroke="none" />
    </svg>
  ),
  anomaly: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinejoin="miter">
      <path d="M12 3.5L21 19.5H3L12 3.5Z" />
      <line x1="12" y1="9.5" x2="12" y2="14" />
      <rect x="11.2" y="15.8" width="1.6" height="1.6" fill="currentColor" stroke="none" />
    </svg>
  ),
  disparity: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="square">
      <path d="M7 8H19M19 8L15.5 4.5M19 8L15.5 11.5" />
      <path d="M17 16H5M5 16L8.5 12.5M5 16L8.5 19.5" strokeOpacity="0.6" />
    </svg>
  ),
  aiPrism: (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="miter">
      <polygon points="12,2.5 21,19.5 3,19.5" />
      <circle cx="12" cy="14" r="1.5" fill="#10b981" stroke="none" />
    </svg>
  ),
  exportBtn: (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square">
      <path d="M4 15.5V19.5H20V15.5" />
      <path d="M12 4.5V15" />
      <polyline points="8 11.5 12 15.5 16 11.5" />
    </svg>
  ),
  returnMap: (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square" strokeLinejoin="miter">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M15 9V13H9" />
      <polyline points="11.5 10.5 9 13 11.5 15.5" />
    </svg>
  ),
};

/* ============================================================================
   2. FORMATTERS & REAL FILE DOWNLOAD UTILITIES
   ============================================================================ */
const formatMoney = (amount, currency = 'USD', compact = true) => {
  const num = Number(amount);
  if (!Number.isFinite(num)) return '—';
  const curr = String(currency || 'USD').toUpperCase();
  const abs = Math.abs(num);
  const sym = curr === 'USD' ? '$' : `${curr} `;
  if (compact && abs >= 1_000_000_000) return `${sym}${(num / 1_000_000_000).toFixed(2)}B`;
  if (compact && abs >= 1_000_000) return `${sym}${(num / 1_000_000).toFixed(2)}M`;
  if (compact && abs >= 10_000) return `${sym}${(num / 1_000).toFixed(1)}K`;
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: curr,
      maximumFractionDigits: abs >= 100 ? 0 : 2,
    }).format(num);
  } catch {
    return `${sym}${num.toLocaleString('en-US', { maximumFractionDigits: abs >= 100 ? 0 : 2 })}`;
  }
};

const formatCompact = (n) => {
  const v = Number(n);
  if (!Number.isFinite(v)) return '—';
  if (Math.abs(v) >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (Math.abs(v) >= 10_000) return `${(v / 1_000).toFixed(1)}K`;
  return Math.round(v).toLocaleString('en-US');
};

const csvEscape = (v) => {
  const s = v == null ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const triggerBlobDownload = (content, filename, mimeType) => {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const pearsonCorr = (xs, ys) => {
  const n = Math.min(xs.length, ys.length);
  if (n < 2) return 0;
  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < n; i += 1) {
    sumX += xs[i];
    sumY += ys[i];
  }
  const meanX = sumX / n;
  const meanY = sumY / n;
  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i += 1) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }
  const denom = Math.sqrt(denX * denY);
  if (denom <= 1e-9) return 0;
  return Math.max(-1, Math.min(1, num / denom));
};

/* ============================================================================
   3. REAL EXPORT TERMINAL MODAL (DOWNLOADS ACTUAL JSON / CSV / PRINT-PDF)
   ============================================================================ */
const ExportModal = ({ onClose, scanData, contextHub, derived }) => {
  const [format, setFormat] = useState('JSON');
  const [statusMsg, setStatusMsg] = useState('');

  const slug = String(contextHub || 'sigma-corridor')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const stamp = new Date().toISOString().slice(0, 10);

  const handleDownload = () => {
    if (!scanData) {
      setStatusMsg('No active scan data loaded yet. Run a corridor scan first.');
      return;
    }

    if (format === 'JSON') {
      const payload = {
        exported_at: new Date().toISOString(),
        target: contextHub,
        h3_cell: derived.cellToken,
        deep_analysis_summary: {
          currency: derived.currency,
          hourly_velocity_local: derived.hourlyLive,
          hourly_benchmark_local: derived.hourlyBenchmark,
          daily_cashflow_local: derived.dailyCashflow,
          projected_24h_local: derived.proj24hTotal,
          projected_7d_local: derived.proj7dTotal,
          active_buyers: derived.activeBuyers,
          visitors_per_hour: derived.visitorsHr,
          conversion_pct: derived.convPct,
          dwell_minutes: derived.dwellMins,
          congestion_ratio: derived.congestionRatio,
          effective_fx: derived.effectiveFx,
          fx_spread_pct: derived.fxSpreadPct,
          clearing_ticket_local: derived.clearingTicket,
        },
        raw_scan_payload: scanData,
      };
      triggerBlobDownload(JSON.stringify(payload, null, 2), `sigma-deep-${slug}-${stamp}.json`, 'application/json');
      setStatusMsg(`Downloaded sigma-deep-${slug}-${stamp}.json`);
      return;
    }

    if (format === 'CSV') {
      const lines = [
        ['Section', 'Metric', 'Value', 'Unit / Notes'].map(csvEscape).join(','),
        ['Overview', 'Target Corridor', contextHub, derived.countryCode].map(csvEscape).join(','),
        ['Overview', 'H3 Spatial Cell', derived.cellToken, derived.phase].map(csvEscape).join(','),
        ['Cashflow', 'Live Instantaneous Velocity', derived.hourlyLive, `${derived.currency}/hr`].map(csvEscape).join(','),
        ['Cashflow', 'Active Trading Benchmark', derived.hourlyBenchmark, `${derived.currency}/hr`].map(csvEscape).join(','),
        ['Cashflow', 'Projected Daily Cashflow', derived.dailyCashflow, derived.currency].map(csvEscape).join(','),
        ['Cashflow', 'ML 24H Projection', derived.proj24hTotal, derived.currency].map(csvEscape).join(','),
        ['Cashflow', 'ML 7D Cumulative Projection', derived.proj7dTotal, derived.currency].map(csvEscape).join(','),
        ['Footfall', 'Hourly Visitors', derived.visitorsHr, 'visitors/hr'].map(csvEscape).join(','),
        ['Footfall', 'Active Buyers', derived.activeBuyers, 'buyers'].map(csvEscape).join(','),
        ['Footfall', 'Physical Conversion', derived.convPct, '%'].map(csvEscape).join(','),
        ['Footfall', 'Device Dwell Time', derived.dwellMins, 'minutes'].map(csvEscape).join(','),
        ['Infrastructure', 'Perimeter Congestion Ratio', derived.congestionRatio, 'x baseline'].map(csvEscape).join(','),
        ['Infrastructure', 'CICO Nodes Mapped', derived.cicoNodes, 'nodes'].map(csvEscape).join(','),
        ['Infrastructure', 'Switch Latency', derived.switchMs, 'ms'].map(csvEscape).join(','),
        ['Settlement', 'Physical Cash Share', derived.cashPct ?? 'N/A', '%'].map(csvEscape).join(','),
        ['Settlement', 'Digital Rails Share', derived.digitalPct ?? 'N/A', '%'].map(csvEscape).join(','),
        ['FX & Clearing', 'Effective Street FX', derived.effectiveFx, `${derived.currency}/USD`].map(csvEscape).join(','),
        ['FX & Clearing', 'FX Spread vs Official', derived.fxSpreadPct.toFixed(2), '%'].map(csvEscape).join(','),
        ['FX & Clearing', 'Clearing Ticket', derived.clearingTicket, derived.currency].map(csvEscape).join(','),
        ['FX & Clearing', 'Verified Price Coverage', derived.priceCoveragePct, `% (${derived.verifiedListings} pts)`].map(csvEscape).join(','),
        '',
        ['7-Day Ledger', 'Date', 'Daily Cashflow', 'Hourly Velocity', 'Rain (mm)', 'Temp (C)'].map(csvEscape).join(','),
        ...derived.trailing7d.map((d) =>
          ['7-Day Ledger', d.label, d.daily, d.hourly, d.rainMm, d.tempC ?? ''].map(csvEscape).join(',')
        ),
        '',
        ['Sector Clearing', 'Sector', 'Median Clearing Price', 'Verified Nodes', 'Status'].map(csvEscape).join(','),
        ...derived.sectorRows.map((s) =>
          ['Sector Clearing', s.name, s.price, s.nodes, s.exportTag || (s.verified ? 'VERIFIED' : 'CALIBRATED')].map(csvEscape).join(',')
        ),
      ];
      triggerBlobDownload(`\uFEFF${lines.join('\n')}`, `sigma-deep-${slug}-${stamp}.csv`, 'text/csv;charset=utf-8;');
      setStatusMsg(`Downloaded sigma-deep-${slug}-${stamp}.csv`);
      return;
    }

    // PDF via clean print-ready monochrome executive report
    const reportHtml = `<!DOCTYPE html>
<html><head><meta charset="utf-8" /><title>1ntegr Deep Analysis — ${contextHub}</title>
<style>
  body { font-family: Inter, -apple-system, sans-serif; color: #111; background: #fff; margin: 36px; line-height: 1.55; }
  h1 { font-size: 24px; margin: 0 0 6px 0; letter-spacing: -0.03em; }
  h2 { font-size: 13px; text-transform: uppercase; letter-spacing: 0.08em; border-bottom: 1px solid #ddd; padding-bottom: 6px; margin: 24px 0 12px 0; }
  .meta { font-family: monospace; font-size: 11px; color: #555; margin-bottom: 20px; }
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 18px; }
  .box { border: 1px solid #ddd; padding: 10px 12px; border-radius: 6px; }
  .k { font-family: monospace; font-size: 9px; color: #666; text-transform: uppercase; }
  .v { font-family: monospace; font-size: 16px; font-weight: 700; margin-top: 4px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 8px; }
  th, td { border-bottom: 1px solid #e5e5e5; text-align: left; padding: 7px 6px; }
  th { font-family: monospace; font-size: 10px; text-transform: uppercase; color: #555; }
  ul { padding-left: 18px; }
</style></head><body>
  <h1>1ntegr Deep Topology Report: ${contextHub}</h1>
  <div class="meta">H3 Cell: ${derived.cellToken} | Phase: ${derived.phase} | Currency: ${derived.currency} | Generated: ${new Date().toLocaleString()}</div>
  <div class="grid">
    <div class="box"><div class="k">Daily Cashflow</div><div class="v">${formatMoney(derived.dailyCashflow, derived.currency)}</div></div>
    <div class="box"><div class="k">Hourly Benchmark</div><div class="v">${formatMoney(derived.hourlyBenchmark, derived.currency)}/hr</div></div>
    <div class="box"><div class="k">Active Buyers</div><div class="v">${formatCompact(derived.activeBuyers)}</div></div>
    <div class="box"><div class="k">Clearing Ticket</div><div class="v">${formatMoney(derived.clearingTicket, derived.currency, false)}</div></div>
  </div>
  <h2>01 // Macro-Level Thesis</h2>
  <p>${derived.macroThesis}</p>
  <h2>02 // Verified Sector & Corridor Ledger</h2>
  <table><thead><tr><th>Sector / Entry</th><th>Status</th><th>Clearing Price (${derived.currency})</th></tr></thead><tbody>
    ${derived.sectorRows.map((r) => `<tr><td>${r.name}</td><td>${r.statusLabel}</td><td>${formatMoney(r.price, derived.currency, false)}</td></tr>`).join('')}
  </tbody></table>
  <h2>03 // Strategic Imperatives</h2>
  <ul>${derived.imperatives.map((imp) => `<li>${imp}</li>`).join('')}</ul>
</body></html>`;

    const win = window.open('', '_blank', 'width=920,height=720');
    if (win) {
      win.document.write(reportHtml);
      win.document.close();
      win.focus();
      setTimeout(() => win.print(), 250);
      setStatusMsg('Opened print-ready PDF report.');
    } else {
      triggerBlobDownload(reportHtml, `sigma-deep-${slug}-${stamp}.html`, 'text/html;charset=utf-8;');
      setStatusMsg(`Popup blocked — saved printable HTML report sigma-deep-${slug}-${stamp}.html`);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0, 0, 0, 0.88)',
        backdropFilter: 'blur(12px)',
        zIndex: 9999,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        padding: '20px',
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: '500px',
          background: '#050505',
          border: '1px solid rgba(255, 255, 255, 0.14)',
          borderRadius: '10px',
          boxShadow: '0 24px 64px rgba(0, 0, 0, 0.9)',
          overflow: 'hidden',
        }}
      >
        <CornerReticles color="rgba(255, 255, 255, 0.35)" size={8} />

        <div
          style={{
            background: '#0a0a0a',
            padding: '14px 20px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span style={{ color: '#ffffff', fontFamily: mono, fontSize: '10.5px', fontWeight: '700', letterSpacing: '0.1em' }}>
            SYSTEM // DEEP_DATA_EXPORT
          </span>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'transparent',
              border: '1px solid rgba(255,255,255,0.12)',
              borderRadius: '4px',
              color: '#a1a1aa',
              fontFamily: mono,
              fontSize: '10px',
              padding: '2px 7px',
              cursor: 'pointer',
            }}
          >
            ESC
          </button>
        </div>

        <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div style={{ fontSize: '12.5px', color: '#a1a1aa', lineHeight: 1.55 }}>
            Export verified live backend telemetry for <strong style={{ color: '#ffffff' }}>{contextHub || 'active corridor'}</strong> ({derived.cellToken}).
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
            {[
              { id: 'JSON', label: 'JSON', sub: 'Full payload' },
              { id: 'CSV', label: 'CSV', sub: 'Flat tables' },
              { id: 'PDF', label: 'PDF / Print', sub: 'Exec brief' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setFormat(opt.id);
                  setStatusMsg('');
                }}
                style={{
                  background: format === opt.id ? '#ffffff' : '#0a0a0a',
                  color: format === opt.id ? '#000000' : '#d4d4d8',
                  border: `1px solid ${format === opt.id ? '#ffffff' : 'rgba(255,255,255,0.1)'}`,
                  borderRadius: '7px',
                  padding: '12px 10px',
                  cursor: 'pointer',
                  fontFamily: mono,
                  textAlign: 'center',
                }}
              >
                <div style={{ fontSize: '11.5px', fontWeight: '700' }}>{opt.label}</div>
                <div style={{ fontSize: '9px', opacity: 0.7, marginTop: '3px' }}>{opt.sub}</div>
              </button>
            ))}
          </div>

          {statusMsg && (
            <div style={{ fontFamily: mono, fontSize: '10.5px', color: '#10b981', background: '#000000', border: '1px solid rgba(16,185,129,0.3)', borderRadius: '6px', padding: '10px 12px' }}>
              &gt; {statusMsg}
            </div>
          )}

          <button
            type="button"
            onClick={handleDownload}
            style={{
              padding: '12px',
              background: '#ffffff',
              color: '#000000',
              border: 'none',
              borderRadius: '7px',
              fontFamily: mono,
              fontSize: '11px',
              fontWeight: '700',
              letterSpacing: '0.06em',
              cursor: 'pointer',
            }}
          >
            {format === 'PDF' ? 'PRINT / SAVE PDF BRIEF' : `DOWNLOAD LIVE ${format} ARCHIVE`}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   4. INTERACTIVE WIDGET SHELL & REAL DIAGNOSTIC AI PANEL
   ============================================================================ */
const BADGE_STYLES = {
  live:       { dot: '#10b981', text: '#a7f3d0', bg: 'rgba(16, 185, 129, 0.08)', border: 'rgba(16, 185, 129, 0.28)', pulse: true },
  recorded:   { dot: '#10b981', text: '#6ee7b7', bg: 'rgba(16, 185, 129, 0.06)', border: 'rgba(16, 185, 129, 0.22)', pulse: false },
  mixed:      { dot: '#f59e0b', text: '#fcd34d', bg: 'rgba(245, 158, 11, 0.08)', border: 'rgba(245, 158, 11, 0.28)', pulse: false },
  closed:     { dot: '#38bdf8', text: '#bae6fd', bg: 'rgba(56, 189, 248, 0.08)', border: 'rgba(56, 189, 248, 0.28)', pulse: false },
  calibrated: { dot: '#71717a', text: '#a1a1aa', bg: 'rgba(255, 255, 255, 0.04)', border: 'rgba(255, 255, 255, 0.12)', pulse: false },
};

const InteractiveNode = ({ title, icon, live, badge, children }) => {
  const activeBadge = badge || (live ? { label: 'LIVE', tone: 'live' } : null);
  const st = activeBadge ? (BADGE_STYLES[activeBadge.tone] || BADGE_STYLES.calibrated) : null;
  return (
    <div
      className="da-card"
      style={{
        background: '#060606',
        border: '1px solid rgba(255, 255, 255, 0.08)',
        borderRadius: '10px',
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        overflow: 'hidden',
        height: '100%',
        transition: 'border-color 0.2s ease',
      }}
    >
      <div style={{ padding: '22px', display: 'flex', flexDirection: 'column', gap: '18px', flex: 1 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
            <span style={{ color: '#a1a1aa', display: 'flex', alignItems: 'center', flexShrink: 0 }}>{icon}</span>
            <span style={{ color: '#a1a1aa', fontSize: '10px', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.1em', fontFamily: mono, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {title}
            </span>
          </div>
          {activeBadge && st && (
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                fontFamily: mono,
                fontSize: '8.5px',
                fontWeight: '600',
                color: st.text,
                background: st.bg,
                border: `1px solid ${st.border}`,
                borderRadius: '4px',
                padding: '2px 6px',
                letterSpacing: '0.07em',
                flexShrink: 0,
                whiteSpace: 'nowrap',
              }}
            >
              <span
                style={{
                  width: '5px',
                  height: '5px',
                  borderRadius: '50%',
                  background: st.dot,
                  boxShadow: st.pulse ? `0 0 8px ${st.dot}` : 'none',
                  animation: st.pulse ? 'pulseLive 1.8s infinite' : 'none',
                }}
              />
              {activeBadge.label}
            </div>
          )}
        </div>
        <div style={{ width: '100%', flex: 1, display: 'flex', flexDirection: 'column', position: 'relative' }}>{children}</div>
      </div>
    </div>
  );
};

const AIPanel = ({ title, content, diagnosticData }) => {
  const [diagOpen, setDiagOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopyVector = () => {
    try {
      navigator.clipboard.writeText(JSON.stringify(diagnosticData || {}, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard restriction
    }
  };

  return (
    <div
      style={{
        gridColumn: '1 / -1',
        background: '#070707',
        border: '1px solid rgba(255, 255, 255, 0.08)',
        borderLeft: '2px solid #ffffff',
        borderRadius: '8px',
        padding: '24px 26px',
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '9px', fontSize: '10.5px', color: '#ffffff', fontFamily: mono, fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.12em' }}>
        {Icons.aiPrism}
        {title}
      </div>
      <div style={{ color: '#a1a1aa', fontSize: '13.5px', lineHeight: '1.75', fontFamily: sans, fontWeight: '400' }}>
        {content}
      </div>
      <div style={{ display: 'flex', gap: '12px', marginTop: '4px', flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={() => setDiagOpen((prev) => !prev)}
          className="da-smart-btn"
          style={{
            padding: '8px 14px',
            background: diagOpen ? '#ffffff' : '#0a0a0a',
            border: `1px solid ${diagOpen ? '#ffffff' : 'rgba(255,255,255,0.14)'}`,
            color: diagOpen ? '#000000' : '#d4d4d8',
            fontSize: '10px',
            fontWeight: '600',
            fontFamily: mono,
            letterSpacing: '0.07em',
            cursor: 'pointer',
            borderRadius: '6px',
            textTransform: 'uppercase',
            transition: 'all 0.2s ease',
          }}
        >
          {diagOpen ? 'Hide Diagnostic' : 'Inspect Telemetry Vector'}
        </button>
        <button
          type="button"
          onClick={handleCopyVector}
          className="da-smart-btn"
          style={{
            padding: '8px 14px',
            background: copied ? '#ffffff' : '#0a0a0a',
            border: `1px solid ${copied ? '#ffffff' : 'rgba(255,255,255,0.14)'}`,
            color: copied ? '#000000' : '#d4d4d8',
            fontSize: '10px',
            fontWeight: '600',
            fontFamily: mono,
            letterSpacing: '0.07em',
            cursor: 'pointer',
            borderRadius: '6px',
            textTransform: 'uppercase',
            transition: 'all 0.2s ease',
          }}
        >
          {copied ? 'Vector JSON Copied' : 'Copy Vector JSON'}
        </button>
      </div>

      {diagOpen && diagnosticData && (
        <pre
          style={{
            margin: 0,
            background: '#000000',
            border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: '6px',
            padding: '12px 14px',
            fontFamily: mono,
            fontSize: '10.5px',
            color: '#d4d4d8',
            overflowX: 'auto',
            lineHeight: 1.55,
          }}
        >
          {JSON.stringify(diagnosticData, null, 2)}
        </pre>
      )}
    </div>
  );
};

/* ============================================================================
   5. EIGHT 100% BACKEND-DRIVEN DEEP ANALYSIS WIDGETS
   ============================================================================ */

/* --- WIDGET 1: LIQUIDITY VOLATILITY (REAL HOURLY HISTOGRAM & 7D PROFILE) --- */
const MacroVolatilityChart = ({ derived }) => {
  const [hoverIdx, setHoverIdx] = useState(null);
  const bars = derived.volatilityBars;

  return (
    <InteractiveNode title="Liquidity & Diurnal Velocity" badge={derived.volatilityBadge} icon={Icons.volatility}>
      {bars.length === 0 ? (
        <div style={{ margin: 'auto', fontFamily: mono, fontSize: '11px', color: '#52525b' }}>
          // Awaiting backend diurnal &amp; 7-day ledger telemetry
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', height: '168px', position: 'relative' }}>
          {hoverIdx != null && bars[hoverIdx] && (
            <div
              style={{
                position: 'absolute',
                top: '-4px',
                right: '0px',
                background: '#050505',
                border: '1px solid rgba(255,255,255,0.2)',
                padding: '7px 10px',
                borderRadius: '6px',
                zIndex: 20,
                fontFamily: mono,
                fontSize: '9.5px',
                pointerEvents: 'none',
              }}
            >
              <div style={{ color: '#71717a' }}>{bars[hoverIdx].label}</div>
              <div style={{ color: '#ffffff', fontWeight: '700', marginTop: '2px' }}>
                {formatMoney(bars[hoverIdx].value, derived.currency)}
                {bars[hoverIdx].unit}
              </div>
              {bars[hoverIdx].meta && <div style={{ color: '#10b981', marginTop: '2px' }}>{bars[hoverIdx].meta}</div>}
              {bars[hoverIdx].provenanceTag && <div style={{ color: bars[hoverIdx].recorded ? '#6ee7b7' : '#a1a1aa', marginTop: '2px', fontSize: '8.5px' }}>{bars[hoverIdx].provenanceTag}</div>}
            </div>
          )}

          <div style={{ flex: 1, display: 'flex', alignItems: 'flex-end', gap: '4px', paddingTop: '28px', position: 'relative' }}>
            {bars.map((b, i) => {
              const isHov = hoverIdx === i;
              return (
                <div
                  key={`${b.label}-${i}`}
                  onMouseEnter={() => setHoverIdx(i)}
                  onMouseLeave={() => setHoverIdx(null)}
                  style={{
                    flex: 1,
                    height: '100%',
                    display: 'flex',
                    alignItems: 'flex-end',
                    cursor: 'crosshair',
                  }}
                >
                  <div
                    style={{
                      width: '100%',
                      height: `${Math.max(10, b.pct)}%`,
                      borderRadius: '2px 2px 0 0',
                      background: b.isHighlight
                        ? '#10b981'
                        : isHov
                        ? '#ffffff'
                        : 'rgba(255, 255, 255, 0.24)',
                      transition: 'background 0.15s ease',
                    }}
                  />
                </div>
              );
            })}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '8px', fontFamily: mono, fontSize: '8.5px', color: '#71717a' }}>
            <span>{bars[0]?.label}</span>
            <span>{derived.volatilityCaption}</span>
            <span>{bars[bars.length - 1]?.label}</span>
          </div>
        </div>
      )}
    </InteractiveNode>
  );
};

/* --- WIDGET 2: EMPIRICAL CLEARING LEDGER (REAL SECTOR / 7D BACKEND ROWS) --- */
const EntityLedgerTable = ({ derived }) => (
  <InteractiveNode title="Empirical Clearing Ledger" badge={derived.priceCardBadge} icon={Icons.ledger}>
    {derived.sectorRows.length === 0 ? (
      <div style={{ margin: 'auto', fontFamily: mono, fontSize: '11px', color: '#52525b' }}>
        // No verified sector or ledger rows returned yet
      </div>
    ) : (
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1.6fr 1fr 1fr', paddingBottom: '10px', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
          <span style={{ fontSize: '9px', color: '#71717a', fontFamily: mono, letterSpacing: '0.08em' }}>SECTOR / ENTRY</span>
          <span style={{ fontSize: '9px', color: '#71717a', fontFamily: mono, letterSpacing: '0.08em' }}>PROVENANCE</span>
          <span style={{ fontSize: '9px', color: '#71717a', fontFamily: mono, letterSpacing: '0.08em', textAlign: 'right' }}>CLEARING</span>
        </div>
        {derived.sectorRows.slice(0, 6).map((row, i) => (
          <div
            key={`${row.name}-${i}`}
            className="da-row-hover"
            style={{
              display: 'grid',
              gridTemplateColumns: '1.6fr 1fr 1fr',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 4px',
              borderBottom: i === Math.min(5, derived.sectorRows.length - 1) ? 'none' : '1px dashed rgba(255,255,255,0.06)',
              transition: 'all 0.18s ease',
            }}
          >
            <span style={{ fontSize: '11.5px', color: '#e4e4e7', fontFamily: sans, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {row.name}
            </span>
            <span style={{ fontSize: '9.5px', color: row.verified ? '#10b981' : row.excluded ? '#fca5a5' : '#fcd34d', fontFamily: mono }}>
              {row.statusLabel}
            </span>
            <span style={{ fontSize: '11.5px', color: '#ffffff', fontWeight: '600', fontFamily: mono, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
              {formatMoney(row.price, derived.currency, false)}
            </span>
          </div>
        ))}
      </div>
    )}
  </InteractiveNode>
);

/* --- WIDGET 3: EMPIRICAL CORRELATION MATRIX (COMPUTED FROM REAL BACKEND SERIES) --- */
const MacroCorrelationGrid = ({ derived }) => {
  const [hoverNode, setHoverNode] = useState(null);
  const chartRef = useRef(null);
  const { labels, matrix } = derived.correlationData;

  const handleHover = (col, row, val, e) => {
    if (!chartRef.current) return;
    const rect = chartRef.current.getBoundingClientRect();
    setHoverNode({
      x: labels[col],
      y: labels[row],
      val,
      posX: Math.min(e.clientX - rect.left + 12, rect.width - 145),
      posY: Math.max(4, e.clientY - rect.top - 42),
    });
  };

  return (
    <InteractiveNode title="Empirical Covariance Matrix" badge={derived.correlationBadge} icon={Icons.matrix}>
      <div ref={chartRef} style={{ display: 'flex', gap: '4px', height: '140px', position: 'relative' }}>
        {hoverNode && (
          <div
            style={{
              position: 'absolute',
              top: hoverNode.posY,
              left: hoverNode.posX,
              background: '#050505',
              border: '1px solid rgba(255,255,255,0.2)',
              padding: '8px 10px',
              borderRadius: '6px',
              zIndex: 100,
              pointerEvents: 'none',
              display: 'flex',
              flexDirection: 'column',
              gap: '3px',
              boxShadow: '0 10px 24px rgba(0,0,0,0.8)',
              fontFamily: mono,
            }}
          >
            <span style={{ fontSize: '9px', color: '#71717a' }}>
              {hoverNode.x} × {hoverNode.y}
            </span>
            <span style={{ fontSize: '11px', color: '#ffffff', fontWeight: '700', fontVariantNumeric: 'tabular-nums' }}>
              r = {hoverNode.val >= 0 ? '+' : ''}
              {hoverNode.val.toFixed(2)}
            </span>
          </div>
        )}

        {matrix.map((colArr, col) => (
          <div key={col} style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {colArr.map((val, row) => {
              const intensity = Math.max(0.08, Math.abs(val) * 0.85);
              return (
                <div
                  key={row}
                  onMouseMove={(e) => handleHover(col, row, val, e)}
                  onMouseLeave={() => setHoverNode(null)}
                  style={{
                    flex: 1,
                    background: col === row ? 'rgba(16, 185, 129, 0.55)' : `rgba(255, 255, 255, ${intensity.toFixed(2)})`,
                    borderRadius: '2px',
                    cursor: 'crosshair',
                    transition: 'transform 0.12s ease',
                  }}
                />
              );
            })}
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '9px', color: '#71717a', fontFamily: mono, borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '12px', marginTop: '14px' }}>
        {labels.map((l) => (
          <span key={l}>{l}</span>
        ))}
      </div>
    </InteractiveNode>
  );
};

/* --- WIDGET 4: PHYSICAL CONVERSION FUNNEL (REAL VISITORS -> BUYERS -> DIGITAL) --- */
const ExtendedConversionFunnel = ({ derived }) => {
  const [hoverVal, setHoverVal] = useState(null);
  const chartRef = useRef(null);
  const stages = derived.funnelStages;

  const handleHover = (stage, e) => {
    if (!chartRef.current) return;
    const rect = chartRef.current.getBoundingClientRect();
    setHoverVal({
      ...stage,
      posX: Math.min(e.clientX - rect.left + 12, rect.width - 155),
      posY: Math.max(4, e.clientY - rect.top - 42),
    });
  };

  return (
    <InteractiveNode title="Physical Conversion Funnel" badge={derived.funnelBadge} icon={Icons.funnel}>
      <div ref={chartRef} style={{ display: 'flex', alignItems: 'flex-end', gap: '8px', height: '164px', position: 'relative' }}>
        {hoverVal && (
          <div
            style={{
              position: 'absolute',
              top: hoverVal.posY,
              left: hoverVal.posX,
              background: '#050505',
              border: '1px solid rgba(255,255,255,0.2)',
              padding: '8px 11px',
              borderRadius: '6px',
              zIndex: 100,
              pointerEvents: 'none',
              display: 'flex',
              flexDirection: 'column',
              gap: '3px',
              boxShadow: '0 10px 24px rgba(0,0,0,0.8)',
              fontFamily: mono,
            }}
          >
            <span style={{ fontSize: '9px', color: '#71717a' }}>{hoverVal.full}</span>
            <span style={{ fontSize: '11px', color: '#ffffff', fontWeight: '700', fontVariantNumeric: 'tabular-nums' }}>
              {formatCompact(hoverVal.v)} {hoverVal.unit}
            </span>
          </div>
        )}

        {stages.map((f, i) => (
          <div
            key={f.l}
            style={{
              flex: 1,
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: '8px',
              cursor: 'crosshair',
              transition: 'transform 0.18s ease',
            }}
            onMouseMove={(e) => handleHover(f, e)}
            onMouseLeave={() => setHoverVal(null)}
          >
            <span style={{ fontFamily: mono, fontSize: '8.5px', color: '#a1a1aa' }}>{formatCompact(f.v)}</span>
            <div style={{ position: 'relative', width: '2px', height: `${Math.max(12, f.pct)}%`, background: 'rgba(255,255,255,0.22)', borderRadius: '1px' }}>
              <div
                style={{
                  position: 'absolute',
                  top: 0,
                  left: '-3px',
                  width: '8px',
                  height: '8px',
                  borderRadius: '2px',
                  background: i === stages.length - 1 ? '#10b981' : '#ffffff',
                }}
              />
            </div>
            <span style={{ fontSize: '8.5px', color: '#71717a', fontFamily: mono }}>{f.l}</span>
          </div>
        ))}
      </div>
    </InteractiveNode>
  );
};

/* --- WIDGET 5: FX SPREAD & REALITY DELTA ARBITRAGE --- */
const ArbitrageTracker = ({ derived }) => (
  <InteractiveNode title="FX & Reality Delta Spreads" badge={derived.fxCardBadge} icon={Icons.arbitrage}>
    <div style={{ display: 'flex', flexDirection: 'column', gap: '15px', paddingTop: '4px' }}>
      {derived.spreadRows.map((r, i) => (
        <div
          key={`${r.label}-${i}`}
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '10px',
            paddingBottom: i === derived.spreadRows.length - 1 ? '0' : '13px',
            borderBottom: i === derived.spreadRows.length - 1 ? 'none' : '1px dashed rgba(255,255,255,0.06)',
          }}
        >
          <span style={{ fontSize: '12.5px', color: '#d4d4d8', fontFamily: sans, fontWeight: '500' }}>{r.label}</span>
          <span style={{ fontSize: '12px', color: r.accent ? '#10b981' : '#ffffff', fontFamily: mono, fontWeight: '700', fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>
            {r.value}
          </span>
        </div>
      ))}
    </div>
  </InteractiveNode>
);

/* --- WIDGET 6: INFRASTRUCTURE, CONGESTION & SENSOR LOAD --- */
const InfraLoadCard = ({ derived }) => (
  <InteractiveNode title="Infrastructure & Sensor Load" badge={derived.infraCardBadge} icon={Icons.infra}>
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', paddingTop: '4px' }}>
      {derived.infraMeters.map((n) => (
        <div key={n.label} style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '10.5px', fontFamily: mono }}>
            <span style={{ color: '#a1a1aa' }}>{n.label}</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span
                style={{
                  fontSize: '8.5px',
                  padding: '2px 6px',
                  borderRadius: '3px',
                  background: n.pct >= 80 ? '#ffffff' : 'rgba(255,255,255,0.06)',
                  color: n.pct >= 80 ? '#000000' : '#a1a1aa',
                  fontWeight: '700',
                }}
              >
                {n.tag}
              </span>
              <span style={{ color: '#ffffff', fontWeight: '700', fontVariantNumeric: 'tabular-nums' }}>{n.display}</span>
            </div>
          </div>
          <div style={{ width: '100%', height: '4px', background: 'rgba(255,255,255,0.07)', borderRadius: '2px', overflow: 'hidden' }}>
            <div
              style={{
                width: `${Math.max(6, Math.min(100, n.pct))}%`,
                height: '100%',
                background: n.pct >= 80 ? '#ffffff' : n.pct >= 50 ? '#a1a1aa' : '#52525b',
              }}
            />
          </div>
        </div>
      ))}
    </div>
  </InteractiveNode>
);

/* --- WIDGET 7: REAL-TIME TELEMETRY SIGNALS & DIVERGENCES --- */
const AnomalyFeed = ({ derived }) => (
  <InteractiveNode title="Verified Ground Signals" badge={{ label: derived.isOpen ? 'LIVE' : 'CLOSED', tone: derived.isOpen ? 'live' : 'closed' }} icon={Icons.anomaly}>
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      {derived.signalLogs.map((a, i) => (
        <div
          key={i}
          style={{
            padding: '12px 14px',
            background: '#0a0a0a',
            border: '1px solid rgba(255,255,255,0.06)',
            borderLeft: `2px solid ${a.level === 'HIGH' ? '#ffffff' : a.level === 'LIVE' ? '#10b981' : a.level === 'CLOSED' ? '#38bdf8' : a.level === 'CAL' ? '#f59e0b' : '#52525b'}`,
            borderRadius: '6px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '5px' }}>
            <span style={{ fontSize: '9.5px', color: '#71717a', fontFamily: mono }}>{a.t}</span>
            <span
              style={{
                fontSize: '8.5px',
                fontFamily: mono,
                fontWeight: '700',
                padding: '2px 6px',
                borderRadius: '3px',
                background: a.level === 'HIGH' ? '#ffffff' : 'rgba(255,255,255,0.06)',
                color: a.level === 'HIGH' ? '#000000' : a.level === 'LIVE' ? '#10b981' : a.level === 'CLOSED' ? '#bae6fd' : a.level === 'CAL' ? '#fcd34d' : '#a1a1aa',
                letterSpacing: '0.06em',
              }}
            >
              {a.level}
            </span>
          </div>
          <div style={{ fontSize: '12.5px', color: '#e4e4e7', fontFamily: sans, lineHeight: 1.45 }}>{a.msg}</div>
        </div>
      ))}
    </div>
  </InteractiveNode>
);

/* --- WIDGET 8: SETTLEMENT & TREASURY FLOAT DISPARITY --- */
const CapitalFlowCard = ({ derived }) => (
  <InteractiveNode title="Settlement & Float Split" badge={derived.capitalCardBadge} icon={Icons.disparity}>
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', paddingTop: '6px' }}>
      {[
        { label: 'Physical Cash vs Digital', left: derived.cashPct ?? 50, right: derived.digitalPct ?? 50, leftTag: 'CASH', rightTag: 'DIGITAL' },
        { label: 'Empirical Price Verification', left: Math.round(derived.priceCoveragePct), right: Math.max(0, 100 - Math.round(derived.priceCoveragePct)), leftTag: 'LIVE', rightTag: 'MODEL' },
        { label: 'Buyer Conversion Efficiency', left: Math.round(derived.convPct), right: Math.max(0, 100 - Math.round(derived.convPct)), leftTag: 'BUY', rightTag: 'PASS' },
      ].map((f) => (
        <div key={f.label} style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: '#a1a1aa', fontFamily: mono }}>
            <span>{f.label}</span>
            <span style={{ color: '#ffffff' }}>
              {f.left}% {f.leftTag} / {f.right}% {f.rightTag}
            </span>
          </div>
          <div style={{ display: 'flex', height: '5px', gap: '2px', background: '#0f0f0f', borderRadius: '2px', overflow: 'hidden' }}>
            <div style={{ width: `${Math.max(4, f.left)}%`, background: '#ffffff' }} />
            <div style={{ width: `${Math.max(4, f.right)}%`, background: '#3f3f46' }} />
          </div>
        </div>
      ))}

      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '9.5px', color: '#71717a', fontFamily: mono, paddingTop: '8px', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
        <span>FLOAT: <strong style={{ color: '#ffffff' }}>{formatMoney(derived.inTransitFloat, derived.currency)}</strong></span>
        <span>{derived.cicoNodes} CICO · {derived.switchMs > 0 ? `${Math.round(derived.switchMs)}ms PING` : 'UNPINGED'}</span>
      </div>
    </div>
  </InteractiveNode>
);

/* ============================================================================
   6. MAIN COMPOSITOR — 100% REAL-TIME BACKEND DRIVEN
   ============================================================================ */
export default function DeepAnalysisTab({ canvasMode, scanData, contextHub, setCanvasMode }) {
  const [exportModal, setExportModal] = useState(false);

  const derived = useMemo(() => {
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

    const currency = String(fin.local_currency || pricing.currency || 'USD').toUpperCase();
    const cellToken = String(ov.h3_cell_id || 'PENDING_LOCK');
    const countryCode = String(ov.country_code || scanData?.structural_ground_truth?.location_meta?.country_code || '').toUpperCase();
    const isOpen = liveDet.is_physically_open_now != null ? Boolean(liveDet.is_physically_open_now) : liveDet.is_currently_open !== false;
    const phase = String(liveDet.realtime_market_phase || liveDet.market_operating_state || tempMob.market_operating_state || 'ACTIVE_TRADING').replace(/_/g, ' ');

    const hourlyBenchmark = Number(liveDet.verified_velocity_floor_local ?? liveDet.active_trading_hour_benchmark_local ?? 0);
    const hourlyLive = Number(liveDet.live_instantaneous_velocity_local ?? (isOpen ? hourlyBenchmark : 0));
    const dailyCashflow = Number(liveDet.projected_daily_cashflow_local ?? fin.daily_volume ?? 0);
    const activeHrs = Number(empScope.active_operating_hours || 11);

    const next24hHourly = Number(mlProj.next_24h_projected_hourly_velocity_local ?? mlProj.next_24h_hourly_velocity_local ?? mlProj.predicted_next_24h_hourly_velocity ?? hourlyBenchmark);
    const proj24hTotal = Number(mlProj.next_24h_cumulative_cashflow_local ?? mlProj.projected_24h_cashflow_local ?? next24hHourly * activeHrs);
    const proj7dTotal = Number(mlProj.projected_7d_cumulative_cashflow_local ?? mlProj.seven_day_cumulative_cashflow_local ?? mlProj.cumulative_7d_cashflow_local ?? proj24hTotal * 7);
    const mlR2 = mlProj.r2_goodness_of_fit ?? mlProj.r2_score ?? mlProj.model_r2 ?? null;
    const mlSamples = mlProj.samples ?? mlProj.sample_count ?? mlProj.training_samples ?? null;
    const delta24hPct = hourlyBenchmark > 0 ? ((next24hHourly - hourlyBenchmark) / hourlyBenchmark) * 100 : 0;

    const visitorsHr = Number(liveDet.trading_benchmark_hourly_visitors ?? liveDet.hourly_visitors_footfall ?? 0);
    const convPct = Number(liveDet.physical_conversion_rate_pct ?? 0);
    const convertingHr = Number(liveDet.trading_benchmark_hourly_converting_buyers ?? Math.round(visitorsHr * (convPct / 100)));
    const benchmarkBuyers = Number(liveDet.trading_benchmark_active_buyers ?? 0);
    const liveBuyersNow = isOpen ? Number(liveDet.active_buyers_live ?? benchmarkBuyers) : 0;
    const activeBuyers = liveBuyersNow;
    const dwellMins = Number(rawCrowd.device_dwell_time_minutes ?? 0);
    const congestionRatio = Number(rawCrowd.live_perimeter_congestion_ratio ?? 1.0);
    const eventPulse = Number(tempMob.live_event_pulse_multiplier ?? 1.0);
    const trafficSource = String(rawCrowd.traffic_source || 'UNVERIFIED');
    const hasLiveTraffic = !['', 'UNVERIFIED', 'NONE', 'UNKNOWN'].includes(trafficSource.toUpperCase());
    const incCount = Number(rawCrowd.tomtom_incidents_count ?? 0);
    const queueM = Number(rawCrowd.waze_jam_queue_meters ?? 0);
    const isFootfallModeled = Boolean(liveDet.is_footfall_sensor_modeled);
    const visitorProvenance = String(scanData?.empirical_verification_scorecard?.visitor_provenance || liveDet.empirical_verification_scorecard?.visitor_provenance || 'UNKNOWN');

    const verifiedMerchants = Number(empScope.scoped_active_stalls ?? scanData?.structural_ground_truth?.verified_merchants_total ?? 0);
    const clearingTicket = Number(liveDet.average_stall_ticket_local ?? pricing.price ?? 0);
    const priceCoveragePct = Number(pricing.live_data_coverage_pct ?? 0);
    const verifiedListings = Number(pricing.verified_data_points ?? 0);
    const pppRatio = pricing.world_bank_ppp_price_level_ratio;

    const fxMakers = Number(forex.active_market_makers_count ?? 0);
    const effectiveFx = Number(forex.effective_rate ?? forex.street_rate ?? forex.official_spot_rate ?? 1);
    const officialFx = Number(forex.official_spot_rate ?? effectiveFx);
    const fxSpreadPct =
      forex.spread_pct != null
        ? Number(forex.spread_pct)
        : officialFx > 0 && effectiveFx > 0
        ? ((effectiveFx - officialFx) / officialFx) * 100
        : 0;

    const hasDigital = floatM.digital_tender_share_estimate != null && Number.isFinite(Number(floatM.digital_tender_share_estimate));
    const digitalPct = hasDigital ? Math.round(Math.max(0, Math.min(100, Number(floatM.digital_tender_share_estimate) * 100))) : null;
    const cashPct = digitalPct != null ? 100 - digitalPct : null;
    const inTransitFloat = Number(floatM.in_transit_settlement_float_local ?? 0);
    const cicoNodes = Number(gateway.cico_nodes_count ?? gateway.mapped_cico_nodes ?? 0);
    const switchMs = Number(gateway.switch_latency_ms ?? gateway.sovereign_switch_latency_ms ?? 0);
    const localHr = planet.local_hour != null ? Number(planet.local_hour) : new Date().getHours();
    const localTimeLabel = `${String(localHr).padStart(2, '0')}:00 LOCAL`;
    const rainMm = Number(planet.precipitation_mm ?? 0);
    const tempC = planet.temperature_c;

    // 7D trailing ledger
    const raw7d = Array.isArray(scanData?.historical_metrics?.trailing_7d_chart) ? scanData.historical_metrics.trailing_7d_chart : [];
    const trailing7d = raw7d.slice(-7).map((r, i) => ({
      label: String(r.date || r.day || r.label || `D${i + 1}`).slice(-5),
      daily: Number(r.daily_cashflow_local ?? r.cashflow_local ?? r.volume ?? (Number(r.hourly_velocity_local || 0) * activeHrs)),
      hourly: Number(r.hourly_velocity_local ?? 0),
      rainMm: Number(r.precipitation_mm ?? r.rain_mm ?? 0),
      tempC: r.temperature_c ?? r.temp_c ?? null,
      recorded: Boolean(r.recorded_in_ledger || r.is_recorded || r.recorded || String(r.provenance || '').toUpperCase() === 'IMMUTABLE_LEDGER_RECORDED'),
    }));
    const recordedDays = trailing7d.filter((d) => d.recorded).length;

    // Observed hourly histogram -> Diurnal Volatility Bars
    const hist = tempMob.observed_hourly_histogram || {};
    const histKeys = Object.keys(hist).map(Number).filter((n) => !Number.isNaN(n)).sort((a, b) => a - b);
    let volatilityBars = [];
    let volatilityCaption = 'OBSERVED HOURLY PROFILE';

    if (histKeys.length >= 4) {
      const maxOcc = Math.max(...histKeys.map((k) => Number(hist[k] || 0)), 1);
      volatilityCaption = 'OBSERVED PROFILE × BENCHMARK';
      volatilityBars = histKeys.map((h) => {
        const occ = Number(hist[h] || 0);
        const estFlow = hourlyBenchmark * (occ / maxOcc);
        return {
          label: `${String(h).padStart(2, '0')}:00`,
          value: estFlow,
          unit: '/hr',
          pct: Math.round((occ / maxOcc) * 100),
          meta: `${occ}% occupancy`,
          recorded: false,
          provenanceTag: 'PROFILE · CALIBRATED BENCHMARK',
          isHighlight: h === localHr,
        };
      });
    } else if (trailing7d.length > 0) {
      const maxD = Math.max(...trailing7d.map((d) => d.daily), 1);
      volatilityCaption = `TRAILING 7D (${recordedDays}/${trailing7d.length} RECORDED)`;
      volatilityBars = trailing7d.map((d, i) => ({
        label: d.label,
        value: d.daily,
        unit: '/day',
        pct: Math.round((d.daily / maxD) * 100),
        meta: d.rainMm > 0 ? `${d.rainMm.toFixed(1)}mm rain` : 'Clear trading',
        recorded: d.recorded,
        provenanceTag: d.recorded ? 'RECORDED (LEDGER)' : 'CALIBRATED (BACKCAST)',
        isHighlight: i === trailing7d.length - 1,
      }));
    }

    // Empirical Clearing Ledger Rows (sector_breakdown -> fallback to trailing7d)
    const rawSectors = Array.isArray(pricing.sector_breakdown) ? pricing.sector_breakdown : [];
    const sectorRows =
      rawSectors.length > 0
        ? rawSectors.map((s) => {
            const pts = Number(s.verified_nodes || 0);
            const verified = Boolean(s.is_empirically_verified);
            const excluded = !verified && pts === 0;
            return {
              name: s.sector_name || 'Local Sector',
              price: Number(s.median_clearing_price_local || 0),
              nodes: pts,
              verified,
              excluded,
              statusLabel: verified ? `LIVE · ${pts} pts` : excluded ? 'EXCLUDED · 0 pts' : `CALIBRATED · ${pts} pts`,
              exportTag: verified ? 'LIVE' : excluded ? 'EXCLUDED' : 'CALIBRATED',
            };
          })
        : trailing7d.map((d) => ({
            name: `Corridor Day ${d.label}`,
            price: d.daily,
            nodes: verifiedMerchants,
            verified: d.recorded,
            excluded: false,
            statusLabel: d.recorded ? `RECORDED · ${formatMoney(d.hourly, currency)}/hr` : `CALIBRATED · ${formatMoney(d.hourly, currency)}/hr`,
            exportTag: d.recorded ? 'RECORDED' : 'CALIBRATED',
          }));

    // Real Backend Shrinkage Empirical Covariance (falls back to local daily vectors)
    const beCov = scanData?.deep_analysis_ui?.empirical_covariance || null;
    const hasBeCov = !!(beCov && Array.isArray(beCov.matrix) && beCov.matrix.length === 4 && Array.isArray(beCov.labels));
    const hasDailySeries = trailing7d.length >= 3;
    const corrLabels = hasBeCov ? beCov.labels : ['Flow', 'Hourly', 'Rain', 'Temp'];
    const vFlow = hasDailySeries ? trailing7d.map((d) => d.daily) : [];
    const vHour = hasDailySeries ? trailing7d.map((d) => d.hourly || d.daily / activeHrs) : [];
    const vRain = hasDailySeries ? trailing7d.map((d) => d.rainMm) : [];
    const vTemp = hasDailySeries && trailing7d.every((d) => d.tempC != null) ? trailing7d.map((d) => Number(d.tempC)) : [];
    const vectors = [vFlow, vHour, vRain, vTemp];
    const corrMatrix = hasBeCov
      ? beCov.matrix
      : vectors.map((va) =>
          vectors.map((vb) => (va.length >= 3 && va.length === vb.length ? pearsonCorr(va, vb) : 0))
        );

    // Real Physical Conversion Funnel (only backend-grounded stages; no hardcoded ~65% or 35% guesses)
    const baseVis = Math.max(1, visitorsHr);
    const funnelStages = [
      { l: 'VISIT', full: 'Trading Benchmark Visitors', v: visitorsHr, unit: '/hr', pct: 100 },
      { l: 'CONV', full: 'Converting Buyers / Hr (Bench)', v: convertingHr, unit: '/hr', pct: Math.round((convertingHr / baseVis) * 100) },
      isOpen
        ? { l: 'LIVE', full: 'Active Buyers Right Now', v: liveBuyersNow, unit: 'now', pct: Math.min(100, Math.round((liveBuyersNow / baseVis) * 100)) }
        : { l: 'BENCH', full: 'Typical Cohort (0 live now)', v: benchmarkBuyers, unit: 'typ', pct: Math.min(100, Math.round((benchmarkBuyers / baseVis) * 100)) },
      ...(digitalPct != null && digitalPct > 0
        ? [{ l: 'DIGI', full: 'Est. Digital Rail Settled', v: Math.round(convertingHr * (digitalPct / 100)), unit: '/hr', pct: Math.round(((convertingHr * (digitalPct / 100)) / baseVis) * 100) }]
        : []),
    ];

    // FX & Reality Delta Spreads
    const realityDelta = scanData?.reality_delta || null;
    const rawDrivers = Array.isArray(realityDelta?.deltas)
      ? realityDelta.deltas
      : Array.isArray(realityDelta?.drivers)
      ? realityDelta.drivers
      : Array.isArray(realityDelta?.divergences)
      ? realityDelta.divergences
      : [];
    const nonFxDrivers = rawDrivers.filter(
      (d) => !String(d?.dimension || d?.label || '').toLowerCase().includes('fx settlement')
    );
    const spreadRows = [
      { label: `FX Spread (${fxMakers > 0 ? `${fxMakers} OTC` : 'spot ref'})`, value: `${fxSpreadPct >= 0 ? '+' : ''}${fxSpreadPct.toFixed(2)}%`, accent: Math.abs(fxSpreadPct) > 0.5 },
      { label: 'ML 24H Forecast vs Bench (CAL)', value: `${delta24hPct >= 0 ? '+' : ''}${delta24hPct.toFixed(1)}%`, accent: delta24hPct >= 0 },
      { label: '14D Event Pulse Multiplier', value: `${eventPulse.toFixed(2)}x`, accent: eventPulse > 1.02 },
      ...nonFxDrivers.slice(0, 3).map((d, i) => {
        const dp = d.drift_pct ?? d.delta_pct ?? d.pct_diff;
        return {
          label: d.dimension || d.label || d.metric || d.title || d.name || `Reality Delta ${i + 1}`,
          value: dp != null && Number.isFinite(Number(dp)) ? `${Number(dp) >= 0 ? '+' : ''}${Number(dp).toFixed(1)}%` : String(d.delta || d.live_reality || 'LIVE').slice(0, 22),
          accent: String(d.severity || '').toUpperCase() === 'HIGH' || (dp != null && Math.abs(Number(dp)) >= 10),
        };
      }),
    ].slice(0, 6);

    // Infrastructure & Congestion Load Meters
    const infraMeters = [
      {
        label: `Perimeter Congestion (${hasLiveTraffic ? (incCount > 0 ? `${incCount} inc` : 'LIVE') : 'UNVERIFIED'})`,
        pct: Math.min(100, Math.round((congestionRatio / 1.8) * 100)),
        display: `${congestionRatio.toFixed(2)}x`,
        tag: !hasLiveTraffic ? 'CAL/NO FEED' : congestionRatio >= 1.3 ? 'HEAVY' : congestionRatio >= 1.05 ? 'ELEVATED' : 'FLUID',
      },
      {
        label: 'Switch Rail Latency',
        pct: switchMs > 0 ? Math.min(100, Math.round((switchMs / 500) * 100)) : 0,
        display: switchMs > 0 ? `${Math.round(switchMs)}ms` : 'UNPINGED',
        tag: switchMs <= 0 ? 'NO PING' : switchMs > 300 ? 'LAG' : 'LIVE PING',
      },
      {
        label: 'Live Empirical Price Coverage',
        pct: Math.round(priceCoveragePct),
        display: `${Math.round(priceCoveragePct)}%`,
        tag: priceCoveragePct >= 80 ? 'LIVE' : priceCoveragePct >= 40 ? 'MIXED' : 'CALIBRATED',
      },
    ];

    // Live Ground Signals Feed
    const signalLogs = [
      {
        t: localTimeLabel,
        level: !isOpen ? 'CLOSED' : congestionRatio >= 1.25 || incCount >= 5 ? 'HIGH' : 'LIVE',
        msg: isOpen
          ? `Phase: ${phase}. Congestion ${congestionRatio.toFixed(2)}x${incCount > 0 ? ` (${incCount} incidents, ${queueM.toLocaleString()}m queue)` : ''} with ${formatCompact(liveBuyersNow)} live buyers now.`
          : `Closed (${phase}) — 0 live buyers right now (${formatCompact(benchmarkBuyers)} trading benchmark). Traffic: ${congestionRatio.toFixed(2)}x${incCount > 0 ? `, ${incCount} active incidents (${queueM.toLocaleString()}m queue)` : ''}.`,
      },
      {
        t: localTimeLabel,
        level: Math.abs(fxSpreadPct) >= 3 ? 'HIGH' : fxMakers > 0 ? 'LIVE' : 'CAL',
        msg: `FX locked at ${effectiveFx.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${currency}/USD (${fxSpreadPct >= 0 ? '+' : ''}${fxSpreadPct.toFixed(2)}% spread · ${fxMakers > 0 ? `${fxMakers} live OTC makers` : 'spot ref only, 0 OTC makers'}).`,
      },
      {
        t: localTimeLabel,
        level: priceCoveragePct >= 60 ? 'LIVE' : 'CAL',
        msg: `${verifiedListings} live listings (${Math.round(priceCoveragePct)}% live coverage) clearing at ${formatMoney(clearingTicket, currency, false)} across ${verifiedMerchants.toLocaleString()} mapped stalls (${cicoNodes} CICO · ${recordedDays}/${trailing7d.length} ledger days recorded).`,
      },
    ];

    const macroThesis =
      scanData?.deep_analysis_ui?.macro_thesis ||
      `Verified corridor telemetry for ${contextHub || 'this location'} registers ${formatMoney(dailyCashflow, currency)} in projected daily clearing volume (${formatMoney(hourlyBenchmark, currency)}/hr active benchmark) across ${verifiedMerchants.toLocaleString()} mapped merchants.`;

    const playbookCard = (Array.isArray(scanData?.dynamic_cards) ? scanData.dynamic_cards : []).find((c) => c?.card_id === 'strategic_playbook');
    const pbSteps = Array.isArray(playbookCard?.visual_spec?.steps) ? playbookCard.visual_spec.steps : [];
    const rawActions = Array.isArray(scanData?.commercial_actions) ? scanData.commercial_actions : [];
    const imperatives =
      pbSteps.length > 0
        ? pbSteps.slice(0, 4).map((s) => `${s.urgency ? `[${s.urgency}] ` : ''}${s.action || s.title || ''}`).filter(Boolean)
        : rawActions.length > 0
        ? rawActions.slice(0, 4).map((a) => (typeof a === 'string' ? a : a.title || a.action || a.directive || a.headline)).filter(Boolean)
        : [
            `Align inventory & staffing to the ${formatMoney(hourlyBenchmark, currency)}/hr active benchmark and ${formatMoney(proj24hTotal, currency)} modeled 24-hour projection.`,
            `Balance cash/digital till float around ${cashPct != null ? `${cashPct}% cash / ${digitalPct}% digital` : `${cicoNodes} verified local CICO rails`}.`,
            `Benchmark unit pricing against the ${formatMoney(clearingTicket, currency, false)} street clearing basket (${Math.round(priceCoveragePct)}% live coverage).`,
          ];

    const volatilityBadge = histKeys.length >= 4
      ? { label: 'PROFILE × BENCH', tone: 'calibrated' }
      : recordedDays === trailing7d.length && trailing7d.length > 0
      ? { label: `${recordedDays}/${trailing7d.length} RECORDED`, tone: 'recorded' }
      : recordedDays > 0
      ? { label: `${recordedDays}/${trailing7d.length} REC · MIXED`, tone: 'mixed' }
      : { label: 'CALIBRATED', tone: 'calibrated' };
    const priceCardBadge = priceCoveragePct >= 80
      ? { label: `LIVE · ${Math.round(priceCoveragePct)}%`, tone: 'live' }
      : priceCoveragePct > 0
      ? { label: `MIXED · ${Math.round(priceCoveragePct)}%`, tone: 'mixed' }
      : { label: 'CALIBRATED', tone: 'calibrated' };
    const correlationBadge = hasBeCov && beCov.is_empirical
      ? { label: beCov.badge_label || `${beCov.sample_count} OBS`, tone: beCov.badge_tone || 'mixed' }
      : recordedDays >= 4
      ? { label: `${recordedDays}/7 RECORDED`, tone: 'recorded' }
      : recordedDays > 0
      ? { label: `${recordedDays}/7 REC · CAL`, tone: 'mixed' }
      : { label: 'CALIBRATED', tone: 'calibrated' };
    const funnelBadge = isOpen
      ? { label: isFootfallModeled ? 'SENSOR MODELED' : 'LIVE · CORPUS', tone: isFootfallModeled ? 'mixed' : 'live' }
      : { label: 'CLOSED · BENCH', tone: 'closed' };
    const fxCardBadge = fxMakers > 0
      ? { label: `LIVE · ${fxMakers} OTC`, tone: 'live' }
      : { label: 'SPOT REF', tone: 'calibrated' };
    const infraCardBadge = hasLiveTraffic
      ? { label: priceCoveragePct >= 60 ? 'LIVE' : 'MIXED', tone: priceCoveragePct >= 60 ? 'live' : 'mixed' }
      : { label: 'CALIBRATED', tone: 'calibrated' };
    const capitalCardBadge = switchMs > 0 && cicoNodes > 0
      ? { label: 'MIXED', tone: 'mixed' }
      : { label: 'CALIBRATED', tone: 'calibrated' };

    return {
      currency, cellToken, countryCode, isOpen, phase,
      hourlyBenchmark, hourlyLive, dailyCashflow, next24hHourly, proj24hTotal, proj7dTotal, mlR2, mlSamples, delta24hPct,
      visitorsHr, convPct, convertingHr, activeBuyers, liveBuyersNow, benchmarkBuyers, dwellMins, congestionRatio, eventPulse,
      trafficSource, hasLiveTraffic, incCount, queueM, isFootfallModeled, visitorProvenance, recordedDays,
      verifiedMerchants, clearingTicket, priceCoveragePct, verifiedListings, pppRatio,
      effectiveFx, officialFx, fxSpreadPct, fxMakers, digitalPct, cashPct, inTransitFloat, cicoNodes, switchMs,
      volatilityBadge, priceCardBadge, correlationBadge, funnelBadge, fxCardBadge, infraCardBadge, capitalCardBadge,
      rainMm, tempC, trailing7d, volatilityBars, volatilityCaption, sectorRows,
      correlationData: { labels: corrLabels, matrix: corrMatrix },
      funnelStages, spreadRows, infraMeters, signalLogs, macroThesis, imperatives, realityDelta,
    };
  }, [scanData, contextHub]);

  const hasScan = Boolean(scanData);

  return (
    <div
      className="sigma-mono-scroll da-root"
      style={{
        position: 'absolute',
        inset: 0,
        opacity: canvasMode === 'analysis' ? 1 : 0,
        pointerEvents: canvasMode === 'analysis' ? 'auto' : 'none',
        background: '#000000',
        padding: '44px 52px',
        overflowY: 'auto',
        overflowX: 'hidden',
        zIndex: 1,
        transition: 'opacity 0.35s ease-in-out',
        fontFamily: sans,
        boxSizing: 'border-box',
      }}
    >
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

      {exportModal && (
        <ExportModal
          onClose={() => setExportModal(false)}
          scanData={scanData}
          contextHub={contextHub}
          derived={derived}
        />
      )}

      <div style={{ position: 'relative', zIndex: 1, width: '100%', maxWidth: '1920px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '40px' }}>
        {/* Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            flexWrap: 'wrap',
            gap: '24px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
            paddingBottom: '26px',
          }}
        >
          <div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
              <span
                style={{
                  width: '6px',
                  height: '6px',
                  borderRadius: '50%',
                  background: !hasScan ? '#71717a' : derived.isOpen ? '#10b981' : '#38bdf8',
                  animation: hasScan && derived.isOpen ? 'pulseLive 2s infinite' : 'none',
                  boxShadow: !hasScan ? 'none' : derived.isOpen ? '0 0 8px rgba(16, 185, 129, 0.8)' : '0 0 8px rgba(56, 189, 248, 0.55)',
                }}
              />
              <span style={{ fontSize: '10.5px', color: '#a1a1aa', fontFamily: mono, textTransform: 'uppercase', letterSpacing: '0.12em', fontWeight: '600' }}>
                DEEP TOPOLOGY TELEMETRY // {hasScan ? `${derived.isOpen ? 'LIVE' : 'CLOSED · BENCHMARK'} · ${derived.phase}` : 'AWAITING SCAN'}
              </span>
            </div>

            <div style={{ fontSize: 'clamp(32px, 3.6vw, 44px)', color: '#ffffff', fontWeight: '700', letterSpacing: '-0.04em', marginBottom: '22px', lineHeight: 1.06 }}>
              {contextHub || 'Macro Topology Synthesis'}
            </div>

            <div style={{ display: 'flex', gap: '32px', flexWrap: 'wrap' }}>
              {[
                { label: 'Spatial Cell', val: derived.cellToken },
                { label: 'Live vs Bench', val: hasScan ? (derived.isOpen ? `${formatMoney(derived.hourlyLive, derived.currency)}/hr LIVE` : `0/hr · ${formatMoney(derived.hourlyBenchmark, derived.currency)}/hr CAL`) : '—' },
                { label: 'Price Coverage', val: hasScan ? (derived.priceCoveragePct > 0 ? `${Math.round(derived.priceCoveragePct)}% LIVE` : '0% · CAL') : '—' },
                { label: '7D Ledger', val: hasScan ? `${derived.recordedDays}/${derived.trailing7d.length} REC` : '—' },
                { label: 'Verified Stalls', val: hasScan ? derived.verifiedMerchants.toLocaleString() : '—' },
                { label: 'Signal Dwell', val: derived.dwellMins > 0 ? `${Math.round(derived.dwellMins)} min` : '—' },
              ].map((t, i) => (
                <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  <span style={{ fontSize: '9px', color: '#71717a', fontFamily: mono, textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                    {t.label}
                  </span>
                  <span style={{ fontSize: '15px', color: '#ffffff', fontFamily: mono, fontWeight: '600', fontVariantNumeric: 'tabular-nums' }}>
                    {t.val}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => setExportModal(true)}
              className="da-btn-secondary"
              style={{
                padding: '10px 16px',
                background: '#0a0a0a',
                border: '1px solid rgba(255, 255, 255, 0.14)',
                borderRadius: '7px',
                color: '#e4e4e7',
                fontSize: '11.5px',
                fontWeight: '600',
                fontFamily: mono,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                transition: 'all 0.18s ease',
              }}
            >
              {Icons.exportBtn} Export Deep Data
            </button>
            <button
              type="button"
              onClick={() => setCanvasMode('map')}
              className="da-btn-primary"
              style={{
                padding: '10px 16px',
                background: '#ffffff',
                border: '1px solid #ffffff',
                borderRadius: '7px',
                color: '#000000',
                cursor: 'pointer',
                fontSize: '11.5px',
                fontWeight: '700',
                fontFamily: mono,
                transition: 'all 0.18s ease',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              {Icons.returnMap} Return to Map
            </button>
          </div>
        </div>

        {!hasScan ? (
          <div style={{ background: '#060606', border: '1px dashed rgba(255,255,255,0.14)', borderRadius: '10px', padding: '48px 32px', textAlign: 'center' }}>
            <div style={{ fontFamily: mono, fontSize: '11px', color: '#10b981', letterSpacing: '0.1em', marginBottom: '10px' }}>
              NO LIVE SCAN LOCKED
            </div>
            <div style={{ fontSize: '15px', color: '#a1a1aa', marginBottom: '20px' }}>
              Run a corridor prompt on the Command Deck to populate real-time deep topology telemetry from your backend.
            </div>
            <button
              type="button"
              onClick={() => setCanvasMode('map')}
              style={{ padding: '10px 18px', background: '#ffffff', color: '#000000', border: 'none', borderRadius: '7px', fontFamily: mono, fontSize: '11px', fontWeight: '700', cursor: 'pointer' }}
            >
              RETURN TO COMMAND DECK
            </button>
          </div>
        ) : (
          <div className="da-main-split" style={{ display: 'flex', gap: '36px', alignItems: 'flex-start' }}>
            {/* LEFT GRID: 8 REAL-TIME WIDGETS + 4 DYNAMIC AI PANELS */}
            <div className="da-widget-grid" style={{ flex: 1, display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '20px', minWidth: 0 }}>
              {/* Block 1 */}
              <MacroVolatilityChart derived={derived} />
              <EntityLedgerTable derived={derived} />
              <AIPanel
                title="Liquidity & Empirical Clearing Synthesis"
                content={`${derived.isOpen ? `Live velocity is ${formatMoney(derived.hourlyLive, derived.currency)}/hr right now` : 'Market is currently closed (0/hr live instantaneous)'}; calibrated active-hour benchmark is ${formatMoney(derived.hourlyBenchmark, derived.currency)}/hr (${formatMoney(derived.dailyCashflow, derived.currency)} projected daily) across ${derived.verifiedMerchants.toLocaleString()} mapped stalls. Observed street clearing sits at ${formatMoney(derived.clearingTicket, derived.currency, false)} (${Math.round(derived.priceCoveragePct)}% live / ${Math.max(0, 100 - Math.round(derived.priceCoveragePct))}% calibrated across ${derived.verifiedListings} live listings).`}
                diagnosticData={{
                  hourly_live: derived.hourlyLive,
                  hourly_benchmark: derived.hourlyBenchmark,
                  daily_cashflow: derived.dailyCashflow,
                  clearing_ticket: derived.clearingTicket,
                  verified_listings: derived.verifiedListings,
                  currency: derived.currency,
                }}
              />

              {/* Block 2 */}
              <MacroCorrelationGrid derived={derived} />
              <ExtendedConversionFunnel derived={derived} />
              <AIPanel
                title="Footfall Conversion & Covariance Synthesis"
                content={`Trading-hour benchmark registers ${formatCompact(derived.visitorsHr)} hourly visitors converting at ${derived.convPct.toFixed(1)}% (${formatCompact(derived.convertingHr)} buying/hr), with ${derived.isOpen ? `${formatCompact(derived.liveBuyersNow)} live buyers now` : `0 live buyers now (${formatCompact(derived.benchmarkBuyers)} typical cohort)`} and ${derived.dwellMins > 0 ? `${Math.round(derived.dwellMins)} min average dwell` : 'verified ground dwell'}. Covariance uses ${derived.recordedDays}/${derived.trailing7d.length} recorded ledger days plus calibrated backcasts with ${derived.rainMm.toFixed(1)}mm live rain.`}
                diagnosticData={{
                  visitors_per_hour: derived.visitorsHr,
                  converting_per_hour: derived.convertingHr,
                  active_buyers: derived.activeBuyers,
                  conversion_pct: derived.convPct,
                  dwell_minutes: derived.dwellMins,
                }}
              />

              {/* Block 3 */}
              <ArbitrageTracker derived={derived} />
              <InfraLoadCard derived={derived} />
              <AIPanel
                title="Street FX, Reality Delta & Infrastructure Limits"
                content={`FX stands at ${derived.effectiveFx.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${derived.currency}/USD (${derived.fxSpreadPct >= 0 ? '+' : ''}${derived.fxSpreadPct.toFixed(2)}% spread · ${derived.fxMakers > 0 ? `${derived.fxMakers} live OTC makers` : 'spot ref only'}). Traffic (${derived.trafficSource}) measures ${derived.congestionRatio.toFixed(2)}x${derived.incCount > 0 ? ` with ${derived.incCount} live incidents` : ''}, 14d event pulse is ${derived.eventPulse.toFixed(2)}x, and switch ping is ${derived.switchMs > 0 ? `${Math.round(derived.switchMs)}ms` : 'unpinged'}.`}
                diagnosticData={{
                  effective_fx: derived.effectiveFx,
                  official_fx: derived.officialFx,
                  fx_spread_pct: derived.fxSpreadPct,
                  congestion_ratio: derived.congestionRatio,
                  event_pulse: derived.eventPulse,
                  switch_latency_ms: derived.switchMs,
                }}
              />

              {/* Block 4 */}
              <AnomalyFeed derived={derived} />
              <CapitalFlowCard derived={derived} />
              <AIPanel
                title="Settlement Rails & Treasury Float Synthesis"
                content={`Tender split is calibrated at ${derived.cashPct != null ? `${derived.cashPct}% cash / ${derived.digitalPct}% digital` : 'local rails'} across ${derived.cicoNodes} mapped CICO nodes, holding ${formatMoney(derived.inTransitFloat, derived.currency)} in modeled in-transit float. Calibrated ML Ridge${derived.mlR2 != null ? ` (R² ${Number(derived.mlR2).toFixed(2)}${derived.mlSamples != null ? `, n=${derived.mlSamples}` : ''})` : ''} projects ${formatMoney(derived.proj24hTotal, derived.currency)} over 24h (${derived.delta24hPct >= 0 ? '+' : ''}${derived.delta24hPct.toFixed(1)}% vs benchmark).`}
                diagnosticData={{
                  cash_pct: derived.cashPct,
                  digital_pct: derived.digitalPct,
                  cico_nodes: derived.cicoNodes,
                  in_transit_float: derived.inTransitFloat,
                  ml_24h_total: derived.proj24hTotal,
                  ml_7d_total: derived.proj7dTotal,
                }}
              />
            </div>

            {/* RIGHT: STICKY FULL ANALYSIS REPORT (100% REAL BACKEND NUMBERS) */}
            <div className="da-report-col" style={{ width: '400px', flexShrink: 0, position: 'sticky', top: '20px', display: 'flex', flexDirection: 'column' }}>
              <div
                className="sigma-mono-scroll"
                style={{
                  position: 'relative',
                  background: '#050505',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  borderRadius: '10px',
                  padding: '32px 28px',
                  display: 'flex',
                  flexDirection: 'column',
                  maxHeight: 'calc(100vh - 110px)',
                  overflowY: 'auto',
                }}
              >
                <CornerReticles color="rgba(255, 255, 255, 0.25)" size={8} />

                <div style={{ fontSize: '10px', color: '#71717a', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.14em', fontFamily: mono, marginBottom: '20px' }}>
                  [ FULL ANALYSIS REPORT ]
                </div>

                <div style={{ fontSize: '22px', color: '#ffffff', fontWeight: '700', letterSpacing: '-0.03em', marginBottom: '28px', lineHeight: '1.25' }}>
                  Macro-Topology:
                  <br />
                  <span style={{ color: '#a1a1aa', fontWeight: '500' }}>{contextHub}</span>
                </div>

                <div style={{ color: '#a1a1aa', fontSize: '13px', lineHeight: '1.75', fontWeight: '400', display: 'flex', flexDirection: 'column', gap: '28px' }}>
                  <div style={{ padding: '14px 16px', background: '#0a0a0a', border: '1px solid rgba(255, 255, 255, 0.08)', borderRadius: '8px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ fontSize: '9px', color: '#ffffff', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.12em', fontFamily: mono, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span>LIVE VS CALIBRATED</span>
                      <span style={{ color: derived.isOpen ? '#10b981' : '#38bdf8' }}>{derived.isOpen ? 'MARKET OPEN' : 'CLOSED'}</span>
                    </div>
                    {[
                      { k: 'Live Now', v: derived.isOpen ? `${formatMoney(derived.hourlyLive, derived.currency)}/hr · ${formatCompact(derived.liveBuyersNow)} buyers` : '0/hr · 0 buyers (closed)', c: derived.isOpen ? '#6ee7b7' : '#bae6fd' },
                      { k: 'Calibrated Bench', v: `${formatMoney(derived.hourlyBenchmark, derived.currency)}/hr · ${formatCompact(derived.benchmarkBuyers)} buyers`, c: '#e4e4e7' },
                      { k: 'Price Feed', v: `${Math.round(derived.priceCoveragePct)}% live (${derived.verifiedListings} pts)`, c: derived.priceCoveragePct >= 60 ? '#6ee7b7' : '#fcd34d' },
                      { k: '7D Ledger', v: `${derived.recordedDays}/${derived.trailing7d.length} recorded · rest backcast`, c: derived.recordedDays >= 4 ? '#6ee7b7' : '#fcd34d' },
                      { k: 'Traffic / FX', v: `${derived.hasLiveTraffic ? 'LIVE' : 'CAL'} · ${derived.fxMakers > 0 ? `${derived.fxMakers} OTC` : 'spot ref'}`, c: '#d4d4d8' },
                      { k: 'Footfall Basis', v: derived.isFootfallModeled ? 'SENSOR MODELED' : String(derived.visitorProvenance).replace(/_/g, ' ').slice(0, 22), c: '#a1a1aa' },
                    ].map((row) => (
                      <div key={row.k} style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', fontSize: '10px', fontFamily: mono, lineHeight: 1.35 }}>
                        <span style={{ color: '#71717a', flexShrink: 0 }}>{row.k}</span>
                        <span style={{ color: row.c, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{row.v}</span>
                      </div>
                    ))}
                  </div>

                  <div>
                    <div style={{ fontSize: '10px', color: '#ffffff', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '10px', fontFamily: mono }}>
                      01 // Macro-Level Thesis
                    </div>
                    <p style={{ margin: 0 }}>{derived.macroThesis}</p>
                  </div>

                  <div>
                    <div style={{ fontSize: '10px', color: '#ffffff', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '14px', fontFamily: mono }}>
                      02 // Verified Ground Indicators
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                      <div style={{ paddingLeft: '12px', borderLeft: '2px solid #ffffff' }}>
                        <div style={{ fontSize: '10px', color: '#ffffff', marginBottom: '4px', fontFamily: mono, fontWeight: '600' }}>
                          24H VELOCITY FORECAST [CALIBRATED ML]
                        </div>
                        <div style={{ color: '#a1a1aa', fontSize: '12px' }}>
                          Projected at <strong style={{ color: '#ffffff' }}>{formatMoney(derived.proj24hTotal, derived.currency)}</strong> ({derived.delta24hPct >= 0 ? '+' : ''}{derived.delta24hPct.toFixed(1)}% vs active benchmark{derived.mlR2 != null ? `, R² ${Number(derived.mlR2).toFixed(2)}` : ''}{derived.mlSamples != null ? `, n=${derived.mlSamples}` : ''}).
                        </div>
                      </div>
                      <div style={{ paddingLeft: '12px', borderLeft: '2px solid #52525b' }}>
                        <div style={{ fontSize: '10px', color: '#d4d4d8', marginBottom: '4px', fontFamily: mono, fontWeight: '600' }}>
                          STREET FX &amp; CONGESTION
                        </div>
                        <div style={{ color: '#a1a1aa', fontSize: '12px' }}>
                          FX spread at <strong style={{ color: '#ffffff' }}>{derived.fxSpreadPct >= 0 ? '+' : ''}{derived.fxSpreadPct.toFixed(2)}%</strong> · perimeter congestion <strong style={{ color: '#ffffff' }}>{derived.congestionRatio.toFixed(2)}x</strong>.
                        </div>
                      </div>
                    </div>
                  </div>

                  <div>
                    <div style={{ fontSize: '10px', color: '#ffffff', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '10px', fontFamily: mono }}>
                      03 // 7-Day Horizon Forecast [Modeled]
                    </div>
                    <p style={{ margin: 0 }}>
                      Cumulative 7-day liquidity projection stands at{' '}
                      <span style={{ color: '#ffffff', fontWeight: '600' }}>{formatMoney(derived.proj7dTotal, derived.currency)}</span>{' '}
                      (calibrated ML Ridge based on {derived.recordedDays}/{derived.trailing7d.length} recorded ledger days) assuming active operating phase stability and current {derived.convPct.toFixed(1)}% physical buyer conversion.
                    </p>
                  </div>

                  <div style={{ padding: '20px', background: '#0a0a0a', border: '1px solid rgba(255, 255, 255, 0.08)', borderRadius: '8px' }}>
                    <div style={{ fontSize: '10px', color: '#ffffff', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '14px', fontFamily: mono, display: 'flex', alignItems: 'center', gap: '8px' }}>
                      {Icons.aiPrism}
                      Strategic Imperatives
                    </div>
                    <ul style={{ margin: 0, paddingLeft: '16px', color: '#a1a1aa', display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '12px', lineHeight: 1.55 }}>
                      {derived.imperatives.map((imp, idx) => (
                        <li key={idx}>{imp}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&display=swap');

        @keyframes pulseLive { 0% { opacity: 1; } 50% { opacity: 0.25; } 100% { opacity: 1; } }
        @keyframes spin { 100% { transform: rotate(360deg); } }

        .da-card:hover { border-color: rgba(255, 255, 255, 0.16) !important; }
        .da-row-hover:hover { background: rgba(255, 255, 255, 0.04) !important; padding-left: 10px !important; }
        .da-smart-btn:hover { background: rgba(255, 255, 255, 0.08) !important; border-color: rgba(255, 255, 255, 0.35) !important; color: #ffffff !important; }
        .da-btn-secondary:hover { background: rgba(255, 255, 255, 0.08) !important; border-color: rgba(255, 255, 255, 0.32) !important; color: #ffffff !important; }
        .da-btn-primary:hover { background: #e4e4e7 !important; border-color: #e4e4e7 !important; }

        @media (max-width: 1280px) {
          .da-main-split { flex-direction: column; }
          .da-report-col { width: 100% !important; position: static !important; }
        }
        @media (max-width: 820px) {
          .da-widget-grid { grid-template-columns: 1fr !important; }
        }
        @media (max-width: 768px) {
          .da-root {
            padding: 18px 14px 28px 14px !important;
          }
          .da-main-split {
            gap: 20px !important;
          }
          .da-widget-grid {
            grid-template-columns: 1fr !important;
            gap: 14px !important;
          }
          .da-card > div {
            padding: 16px !important;
            gap: 14px !important;
          }
          .da-report-col > .sigma-mono-scroll {
            padding: 20px 16px !important;
            max-height: none !important;
            overflow-y: visible !important;
          }
          .da-btn-secondary,
          .da-btn-primary {
            flex: 1 1 auto !important;
            justify-content: center !important;
            padding: 9px 12px !important;
            font-size: 10.5px !important;
          }
          .da-smart-btn {
            flex: 1 1 auto !important;
            text-align: center !important;
          }
        }

        .sigma-mono-scroll { color-scheme: dark; }
        .sigma-mono-scroll::-webkit-scrollbar { width: 5px; height: 5px; }
        .sigma-mono-scroll::-webkit-scrollbar-track { background: #000000; }
        .sigma-mono-scroll::-webkit-scrollbar-button { display: none; width: 0; height: 0; }
        .sigma-mono-scroll::-webkit-scrollbar-thumb { background: rgba(255, 255, 255, 0.16); border-radius: 999px; }
        .sigma-mono-scroll::-webkit-scrollbar-thumb:hover { background: rgba(255, 255, 255, 0.38); }
      `}</style>
    </div>
  );
}