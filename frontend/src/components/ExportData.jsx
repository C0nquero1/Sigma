import React, { useState, useMemo } from 'react';
import {
  Database,
  CheckCircle2,
  RefreshCw,
  Download,
  FileText,
  FileJson,
  FileSpreadsheet,
  Calendar,
  CheckSquare,
  Square,
  PieChart as PieChartIcon,
  FileArchive,
  Clock,
  Activity,
  ShieldAlert,
} from 'lucide-react';

const sans = "'Inter', 'SF Pro Display', -apple-system, BlinkMacSystemFont, sans-serif";
const mono = "'JetBrains Mono', 'Geist Mono', ui-monospace, SFMono-Regular, monospace";

const CornerReticles = ({ color = 'rgba(16, 185, 129, 0.45)', size = 7 }) => (
  <>
    <span style={{ position: 'absolute', top: -1, left: -1, width: size, height: size, borderTop: `1.5px solid ${color}`, borderLeft: `1.5px solid ${color}`, pointerEvents: 'none' }} />
    <span style={{ position: 'absolute', top: -1, right: -1, width: size, height: size, borderTop: `1.5px solid ${color}`, borderRight: `1.5px solid ${color}`, pointerEvents: 'none' }} />
    <span style={{ position: 'absolute', bottom: -1, left: -1, width: size, height: size, borderBottom: `1.5px solid ${color}`, borderLeft: `1.5px solid ${color}`, pointerEvents: 'none' }} />
    <span style={{ position: 'absolute', bottom: -1, right: -1, width: size, height: size, borderBottom: `1.5px solid ${color}`, borderRight: `1.5px solid ${color}`, pointerEvents: 'none' }} />
  </>
);

const csvEscape = (v) => {
  const s = v == null ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const xmlEscape = (v) =>
  String(v == null ? '' : v)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const formatBytes = (bytes) => {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
};

const downloadBlob = (content, filename, mimeType) => {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return blob.size;
};

export default function ExportDataView({ scanData = null, contextHub = '' }) {
  const [timeRange, setTimeRange] = useState('7D');
  const [selectedFormat, setSelectedFormat] = useState('CSV');
  const [selectedModules, setSelectedModules] = useState(['velocity', 'demand', 'market', 'actions']);
  const [exportState, setExportState] = useState('idle'); // idle | loading | success
  const [historyLogs, setHistoryLogs] = useState([]);
  const [notice, setNotice] = useState('');

  const hasLiveScan = Boolean(scanData);
  const activeTarget = String(
    contextHub ||
      scanData?.city_overview?.city_name ||
      scanData?.temporal_context?.mobile_device_telemetry?.venue_anchor ||
      'No Active Scan'
  );

  const toggleModule = (id) => {
    setSelectedModules((prev) =>
      prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]
    );
  };

  // Extract real structured tables from scanData
  const buildStructuredExport = useMemo(() => {
    const fin = scanData?.financial_metrics || {};
    const liveDet = fin.live_deterministic || {};
    const mlProj = fin.ml_projected || {};
    const pricing = fin.pricing_matrix || {};
    const forex = fin.forex_telemetry || {};
    const floatM = liveDet.treasury_float_metrics || {};
    const rawCrowd = scanData?.physical_funnel?.raw_physical_telemetry || {};
    const tempMob = scanData?.temporal_context?.mobile_device_telemetry || {};
    const gateway = scanData?.digital_gateway || {};
    const empScope = scanData?.structural_ground_truth?.empirical_scope || {};
    const ov = scanData?.city_overview || {};
    const currency = String(fin.local_currency || pricing.currency || 'USD').toUpperCase();

    const trailing7d = Array.isArray(scanData?.historical_metrics?.trailing_7d_chart)
      ? scanData.historical_metrics.trailing_7d_chart
      : [];
    const sectors = Array.isArray(pricing.sector_breakdown) ? pricing.sector_breakdown : [];
    const actions = Array.isArray(scanData?.commercial_actions) ? scanData.commercial_actions : [];
    const hist = tempMob.observed_hourly_histogram || {};
    const histKeys = Object.keys(hist).map(Number).filter((n) => !Number.isNaN(n)).sort((a, b) => a - b);

    return {
      currency,
      h3Cell: ov.h3_cell_id || 'N/A',
      countryCode: ov.country_code || '',
      velocityRows: [
        ['Target Corridor', activeTarget, ov.country_code || ''],
        ['H3 Spatial Cell', ov.h3_cell_id || 'N/A', ''],
        ['Currency', currency, ''],
        ['Live Instantaneous Velocity', liveDet.live_instantaneous_velocity_local ?? 0, `${currency}/hr`],
        ['Active Trading Benchmark', liveDet.verified_velocity_floor_local ?? liveDet.active_trading_hour_benchmark_local ?? 0, `${currency}/hr`],
        ['Projected Daily Cashflow', liveDet.projected_daily_cashflow_local ?? fin.daily_volume ?? 0, currency],
        ['ML 24H Cashflow Projection', mlProj.next_24h_cumulative_cashflow_local ?? mlProj.projected_24h_cashflow_local ?? 0, currency],
        ['ML 7D Cumulative Cashflow', mlProj.seven_day_cumulative_cashflow_local ?? mlProj.cumulative_7d_cashflow_local ?? 0, currency],
        ['Average Clearing Ticket', liveDet.average_stall_ticket_local ?? pricing.price ?? 0, currency],
        ['Digital Tender Share', floatM.digital_tender_share_estimate != null ? `${Math.round(Number(floatM.digital_tender_share_estimate) * 100)}%` : 'N/A', 'ratio'],
        ['In-Transit Settlement Float', floatM.in_transit_settlement_float_local ?? 0, currency],
        ['Effective Street FX Rate', forex.effective_rate ?? forex.official_spot_rate ?? 1, `${currency}/USD`],
        ['Mapped CICO Nodes', gateway.cico_nodes_count ?? gateway.mapped_cico_nodes ?? 0, 'nodes'],
        ['Switch Latency', gateway.switch_latency_ms ?? gateway.sovereign_switch_latency_ms ?? 0, 'ms'],
      ],
      trailingRows: trailing7d.map((r) => [
        r.date || r.day || r.label || '',
        r.daily_cashflow_local ?? r.cashflow_local ?? r.volume ?? 0,
        r.hourly_velocity_local ?? 0,
        r.precipitation_mm ?? r.rain_mm ?? 0,
        r.temperature_c ?? r.temp_c ?? '',
      ]),
      demandRows: [
        ['Hourly Visitors Footfall', liveDet.trading_benchmark_hourly_visitors ?? liveDet.hourly_visitors_footfall ?? 0, 'visitors/hr'],
        ['Live Active Buyers', liveDet.active_buyers_live ?? 0, 'buyers'],
        ['Trading Benchmark Buyers', liveDet.trading_benchmark_active_buyers ?? 0, 'buyers'],
        ['Physical Conversion Rate', liveDet.physical_conversion_rate_pct ?? 0, '%'],
        ['Average Device Dwell Time', rawCrowd.device_dwell_time_minutes ?? 0, 'minutes'],
        ['Perimeter Congestion Ratio', rawCrowd.live_perimeter_congestion_ratio ?? 1, 'x baseline'],
        ['Live Event Pulse Multiplier', tempMob.live_event_pulse_multiplier ?? 1, 'x'],
        ['Operating Hours Window', `${empScope.open_hour ?? 8}:00 - ${empScope.close_hour ?? 20}:00`, 'local'],
        ...histKeys.map((h) => [`Hourly Occupancy ${String(h).padStart(2, '0')}:00`, hist[h], '%']),
      ],
      marketRows: [
        ['Verified Local Stalls', empScope.scoped_active_stalls ?? scanData?.structural_ground_truth?.verified_merchants_total ?? 0, 'merchants'],
        ['Live Price Coverage', pricing.live_data_coverage_pct ?? 0, '%'],
        ['Verified Price Data Points', pricing.verified_data_points ?? 0, 'listings'],
        ['World Bank PPP Ratio', pricing.world_bank_ppp_price_level_ratio ?? 'N/A', 'index'],
        ...sectors.map((s) => [
          `Sector: ${s.sector_name}`,
          s.median_clearing_price_local ?? 0,
          s.is_empirically_verified ? `VERIFIED (${s.verified_nodes || 0} pts)` : 'CALIBRATED',
        ]),
      ],
      actionRows: [
        ['Macro Thesis', scanData?.deep_analysis_ui?.macro_thesis || 'N/A', 'AI Synthesis'],
        ['Reality Delta Summary', scanData?.reality_delta?.summary || scanData?.reality_delta?.headline || 'N/A', `${scanData?.reality_delta?.max_delta_pct ?? 0}%`],
        ...actions.map((a, idx) => [
          `Action ${idx + 1}`,
          typeof a === 'string' ? a : a.title || a.action || a.directive || a.headline || '',
          typeof a === 'string' ? 'HIGH' : `${String(a.priority || 'HIGH').toUpperCase()} | ${a.impact || a.category || ''}`,
        ]),
      ],
    };
  }, [scanData, activeTarget]);

  const compileExportArtifact = (format, modules, range) => {
    const slug = activeTarget.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'sigma-telemetry';
    const stamp = new Date().toISOString().slice(0, 10);

    if (format === 'JSON') {
      const payload = {
        exported_at: new Date().toISOString(),
        target: activeTarget,
        time_horizon: range,
        included_modules: modules,
        currency: buildStructuredExport.currency,
        data: {
          ...(modules.includes('velocity') ? { velocity: scanData.financial_metrics, trailing_7d: scanData.historical_metrics, digital_gateway: scanData.digital_gateway } : {}),
          ...(modules.includes('demand') ? { demand_and_footfall: scanData.physical_funnel, temporal_context: scanData.temporal_context } : {}),
          ...(modules.includes('market') ? { market_and_pricing: scanData.financial_metrics?.pricing_matrix, ground_truth: scanData.structural_ground_truth, reality_delta: scanData.reality_delta } : {}),
          ...(modules.includes('actions') ? { commercial_actions: scanData.commercial_actions, deep_analysis_ui: scanData.deep_analysis_ui, dynamic_cards: scanData.dynamic_cards } : {}),
        },
      };
      return {
        filename: `sigma-${slug}-${range.toLowerCase()}-${stamp}.json`,
        mime: 'application/json',
        content: JSON.stringify(payload, null, 2),
      };
    }

    if (format === 'CSV') {
      const lines = [
        ['Module', 'Metric / Item', 'Value', 'Unit / Detail'].map(csvEscape).join(','),
        ['Meta', 'Target Corridor', activeTarget, `Horizon: ${range} | Cell: ${buildStructuredExport.h3Cell}`].map(csvEscape).join(','),
      ];
      if (modules.includes('velocity')) {
        buildStructuredExport.velocityRows.forEach((r) => lines.push(['Velocity', ...r].map(csvEscape).join(',')));
        if (buildStructuredExport.trailingRows.length > 0) {
          lines.push(['TrailingLedger', 'Date', 'Daily Cashflow', 'Hourly Velocity / Weather'].map(csvEscape).join(','));
          buildStructuredExport.trailingRows.forEach((r) =>
            lines.push(['TrailingLedger', r[0], r[1], `Hourly: ${r[2]} | Rain: ${r[3]}mm | Temp: ${r[4]}C`].map(csvEscape).join(','))
          );
        }
      }
      if (modules.includes('demand')) {
        buildStructuredExport.demandRows.forEach((r) => lines.push(['Demand', ...r].map(csvEscape).join(',')));
      }
      if (modules.includes('market')) {
        buildStructuredExport.marketRows.forEach((r) => lines.push(['Market', ...r].map(csvEscape).join(',')));
      }
      if (modules.includes('actions')) {
        buildStructuredExport.actionRows.forEach((r) => lines.push(['Actions', ...r].map(csvEscape).join(',')));
      }
      return {
        filename: `sigma-${slug}-${range.toLowerCase()}-${stamp}.csv`,
        mime: 'text/csv;charset=utf-8;',
        content: `\uFEFF${lines.join('\n')}`,
      };
    }

    if (format === 'XLSX') {
      const makeSheet = (name, headers, rows) => {
        const xmlRows = [
          `<Row>${headers.map((h) => `<Cell><Data ss:Type="String">${xmlEscape(h)}</Data></Cell>`).join('')}</Row>`,
          ...rows.map(
            (r) =>
              `<Row>${r
                .map((cell) => {
                  const isNum = typeof cell === 'number' && Number.isFinite(cell);
                  return `<Cell><Data ss:Type="${isNum ? 'Number' : 'String'}">${xmlEscape(cell)}</Data></Cell>`;
                })
                .join('')}</Row>`
          ),
        ].join('');
        return `<Worksheet ss:Name="${xmlEscape(name.slice(0, 31))}"><Table>${xmlRows}</Table></Worksheet>`;
      };

      const sheets = [];
      if (modules.includes('velocity')) {
        sheets.push(makeSheet('Cash_Velocity', ['Metric', 'Value', 'Unit'], buildStructuredExport.velocityRows));
        if (buildStructuredExport.trailingRows.length > 0) {
          sheets.push(makeSheet('7D_Ledger', ['Date', 'Daily Cashflow', 'Hourly Velocity', 'Rain mm', 'Temp C'], buildStructuredExport.trailingRows));
        }
      }
      if (modules.includes('demand')) {
        sheets.push(makeSheet('Demand_Footfall', ['Metric', 'Value', 'Unit'], buildStructuredExport.demandRows));
      }
      if (modules.includes('market')) {
        sheets.push(makeSheet('Market_Pricing', ['Metric / Sector', 'Value', 'Notes'], buildStructuredExport.marketRows));
      }
      if (modules.includes('actions')) {
        sheets.push(makeSheet('AI_Actions', ['Type', 'Directive / Synthesis', 'Priority / Impact'], buildStructuredExport.actionRows));
      }

      const xml = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
${sheets.join('\n')}
</Workbook>`;
      return {
        filename: `sigma-${slug}-${range.toLowerCase()}-${stamp}.xls`,
        mime: 'application/vnd.ms-excel;charset=utf-8;',
        content: xml,
      };
    }

    // PDF Print-Ready Monochrome Executive Brief
    const buildTableHtml = (title, rows) => `
      <h2>${xmlEscape(title)}</h2>
      <table><thead><tr><th>Metric / Item</th><th>Value</th><th>Unit / Notes</th></tr></thead><tbody>
        ${rows.map((r) => `<tr><td>${xmlEscape(r[0])}</td><td><strong>${xmlEscape(r[1])}</strong></td><td>${xmlEscape(r[2] ?? '')}</td></tr>`).join('')}
      </tbody></table>`;

    const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8" /><title>1ntegr Telemetry Brief — ${xmlEscape(activeTarget)}</title>
<style>
  body { font-family: Inter, -apple-system, sans-serif; color: #111; background: #fff; margin: 36px; line-height: 1.5; }
  h1 { font-size: 24px; margin: 0 0 6px 0; letter-spacing: -0.03em; }
  .meta { font-family: monospace; font-size: 11px; color: #555; margin-bottom: 24px; }
  h2 { font-size: 12px; font-family: monospace; text-transform: uppercase; letter-spacing: 0.08em; border-bottom: 1px solid #ddd; padding-bottom: 5px; margin: 24px 0 10px 0; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th, td { border-bottom: 1px solid #ececec; text-align: left; padding: 7px 6px; vertical-align: top; }
  th { font-family: monospace; font-size: 10px; color: #555; text-transform: uppercase; }
</style></head><body>
  <h1>1ntegr Intelligence Report — ${xmlEscape(activeTarget)}</h1>
  <div class="meta">Horizon: ${range} | H3 Cell: ${xmlEscape(buildStructuredExport.h3Cell)} | Currency: ${xmlEscape(buildStructuredExport.currency)} | Exported: ${new Date().toLocaleString()}</div>
  ${modules.includes('velocity') ? buildTableHtml('01 // Cash Velocity & Liquidity', buildStructuredExport.velocityRows) : ''}
  ${modules.includes('demand') ? buildTableHtml('02 // Demand & Footfall Telemetry', buildStructuredExport.demandRows) : ''}
  ${modules.includes('market') ? buildTableHtml('03 // Market Clearing & Ground Truth', buildStructuredExport.marketRows) : ''}
  ${modules.includes('actions') ? buildTableHtml('04 // AI Synthesis & Action Plan', buildStructuredExport.actionRows) : ''}
</body></html>`;

    return {
      filename: `sigma-${slug}-${range.toLowerCase()}-${stamp}.html`,
      mime: 'text/html;charset=utf-8;',
      content: html,
      isPrintablePdf: true,
    };
  };

  const executeArtifact = (artifact) => {
    if (artifact.isPrintablePdf) {
      const win = window.open('', '_blank', 'width=940,height=720');
      if (win) {
        win.document.write(artifact.content);
        win.document.close();
        win.focus();
        setTimeout(() => win.print(), 250);
        return new Blob([artifact.content], { type: artifact.mime }).size;
      }
    }
    return downloadBlob(artifact.content, artifact.filename, artifact.mime);
  };

  const handleExport = () => {
    if (exportState !== 'idle' || selectedModules.length === 0) return;
    if (!hasLiveScan) {
      setNotice('Run a corridor scan on the Command Deck first so 1ntegr has live backend telemetry to export.');
      return;
    }

    setNotice('');
    setExportState('loading');

    setTimeout(() => {
      const artifact = compileExportArtifact(selectedFormat, selectedModules, timeRange);
      const byteSize = executeArtifact(artifact);

      const moduleLabels = {
        velocity: 'Velocity',
        demand: 'Demand',
        market: 'Market',
        actions: 'AI Actions',
      };
      const newEntry = {
        id: `EXP-${String(historyLogs.length + 1).padStart(3, '0')}`,
        date: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        target: activeTarget,
        modules: selectedModules.map((m) => moduleLabels[m] || m).join(', '),
        format: selectedFormat,
        size: formatBytes(byteSize),
        artifact,
      };

      setHistoryLogs((prev) => [newEntry, ...prev]);
      setExportState('success');
      setTimeout(() => setExportState('idle'), 2400);
    }, 350);
  };

  return (
    <div
      className="sigma-mono-scroll exp-page-root"
      style={{
        flex: 1,
        height: '100%',
        background: '#000000',
        color: '#ffffff',
        padding: '22px 3vw 48px 3vw',
        overflowY: 'auto',
        fontFamily: sans,
        position: 'relative',
        boxSizing: 'border-box',
      }}
    >
      {/* Subtle Monochrome Dot-Matrix Grid */}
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

      <div
        className="exp-page-inner"
        style={{
          position: 'relative',
          zIndex: 1,
          maxWidth: '1040px',
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '18px',
        }}
      >
        {/* PAGE HEADER */}
        <div
          className="exp-page-header"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            flexWrap: 'wrap',
            gap: '12px',
            paddingBottom: '14px',
            borderBottom: '1px solid rgba(255,255,255,0.08)',
            animation: 'fadeIn 0.5s ease-out backwards',
          }}
        >
          <div>
            <div style={{ fontSize: '9px', color: '#10b981', fontFamily: mono, textTransform: 'uppercase', letterSpacing: '0.12em', marginBottom: '5px', fontWeight: '700' }}>
              SYSTEM TELEMETRY // EXPORT ENGINE
            </div>
            <h1 className="exp-page-title" style={{ fontSize: 'clamp(19px, 2vw, 23px)', fontWeight: '700', color: '#ffffff', margin: '0 0 4px 0', letterSpacing: '-0.03em', lineHeight: 1.12 }}>
              Export Intelligence Reports
            </h1>
            <p style={{ fontSize: '12px', color: '#a1a1aa', margin: 0, fontFamily: sans, fontWeight: '400', lineHeight: 1.45 }}>
              Extract verified real-time backend arrays and corridor analytics for external processing.
            </p>
          </div>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              padding: '5px 10px',
              borderRadius: '6px',
              background: hasLiveScan ? '#060a08' : '#080808',
              border: hasLiveScan ? '1px solid rgba(16, 185, 129, 0.4)' : '1px solid rgba(255,255,255,0.12)',
              fontFamily: mono,
              fontSize: '9.5px',
              color: hasLiveScan ? '#10b981' : '#a1a1aa',
              fontWeight: '700',
              letterSpacing: '0.06em',
            }}
          >
            <span style={{ width: '5px', height: '5px', borderRadius: '50%', background: hasLiveScan ? '#10b981' : '#52525b' }} />
            {hasLiveScan ? `TARGET // ${activeTarget.toUpperCase()}` : 'AWAITING LIVE SCAN'}
          </div>
        </div>

        {/* SPLIT VIEW ARCHITECTURE */}
        <div className="exp-grid-split" style={{ gap: '16px', animation: 'fadeIn 0.55s ease-out 0.08s backwards' }}>
          {/* LEFT: Configuration Terminal */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {/* 1. Time Horizon Selection */}
            <div className="exp-card" style={{ position: 'relative', background: '#060606', borderRadius: '10px', padding: '16px 18px', border: '1px solid rgba(255,255,255,0.09)' }}>
              <CornerReticles />
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                <Calendar size={14} color="#10b981" strokeWidth={1.8} />
                <h3 style={{ fontSize: '13px', fontWeight: '650', color: '#ffffff', fontFamily: sans, letterSpacing: '-0.02em', margin: 0 }}>
                  Extraction Time Horizon
                </h3>
              </div>

              <div className="exp-grid-4" style={{ gap: '8px' }}>
                {[
                  { id: '24H', label: 'Last 24 Hours' },
                  { id: '7D', label: 'Trailing 7 Days' },
                  { id: '30D', label: 'Last 30 Days' },
                  { id: 'ALL', label: 'All Time' },
                ].map((range) => {
                  const isActive = timeRange === range.id;
                  return (
                    <button
                      type="button"
                      key={range.id}
                      onClick={() => setTimeRange(range.id)}
                      style={{
                        padding: '8px 6px',
                        borderRadius: '7px',
                        cursor: 'pointer',
                        textAlign: 'center',
                        background: isActive ? '#0a1410' : '#0a0a0a',
                        color: isActive ? '#10b981' : '#a1a1aa',
                        border: `1px solid ${isActive ? '#10b981' : 'rgba(255,255,255,0.09)'}`,
                        transition: 'all 0.18s ease',
                        fontWeight: '700',
                        fontFamily: mono,
                        fontSize: '10px',
                        letterSpacing: '0.01em',
                      }}
                      className={!isActive ? 'mono-hover' : ''}
                    >
                      {range.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Telemetry Modules Selection */}
            <div className="exp-card" style={{ background: '#060606', borderRadius: '10px', padding: '16px 18px', border: '1px solid rgba(255,255,255,0.09)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Database size={14} color="#10b981" strokeWidth={1.8} />
                  <h3 style={{ fontSize: '13px', fontWeight: '650', color: '#ffffff', fontFamily: sans, letterSpacing: '-0.02em', margin: 0 }}>
                    Data Modules Included
                  </h3>
                </div>
                <span style={{ fontFamily: mono, fontSize: '9.5px', color: '#10b981', fontWeight: '700', fontVariantNumeric: 'tabular-nums' }}>
                  {selectedModules.length}/4 SELECTED
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                {[
                  { id: 'velocity', icon: Activity, title: 'Cash Velocity & Liquidity Metrics', desc: 'Hourly & daily clearing, 7-day ledger, FX spread, and settlement float.' },
                  { id: 'demand', icon: Activity, title: 'Demand & Footfall Telemetry', desc: 'Hourly occupancy histogram, active buyers, dwell time, and congestion.' },
                  { id: 'market', icon: PieChartIcon, title: 'Market Clearing & Ground Truth', desc: 'Verified merchant density, sector clearing prices, and live coverage.' },
                  { id: 'actions', icon: ShieldAlert, title: 'AI Synthesis & Execution Logs', desc: 'Macro thesis, Reality Delta drivers, and executable directives.' },
                ].map((mod) => {
                  const isChecked = selectedModules.includes(mod.id);
                  const Icon = mod.icon;
                  return (
                    <div
                      key={mod.id}
                      onClick={() => toggleModule(mod.id)}
                      style={{
                        padding: '10px 12px',
                        borderRadius: '8px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        cursor: 'pointer',
                        background: isChecked ? '#080e0b' : '#080808',
                        border: `1px solid ${isChecked ? 'rgba(16, 185, 129, 0.35)' : 'rgba(255,255,255,0.06)'}`,
                        transition: 'all 0.18s ease',
                      }}
                      className="mono-hover"
                    >
                      <div style={{ color: isChecked ? '#10b981' : '#52525b', display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                        {isChecked ? <CheckSquare size={16} strokeWidth={2} /> : <Square size={16} strokeWidth={1.7} />}
                      </div>
                      <div
                        style={{
                          width: '26px',
                          height: '26px',
                          borderRadius: '6px',
                          background: isChecked ? 'rgba(16, 185, 129, 0.12)' : 'rgba(255,255,255,0.03)',
                          border: `1px solid ${isChecked ? 'rgba(16, 185, 129, 0.3)' : 'rgba(255,255,255,0.08)'}`,
                          color: isChecked ? '#10b981' : '#71717a',
                          display: 'flex',
                          justifyContent: 'center',
                          alignItems: 'center',
                          flexShrink: 0,
                        }}
                      >
                        <Icon size={13} strokeWidth={1.8} />
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '12.5px', fontWeight: '600', color: isChecked ? '#ffffff' : '#a1a1aa', letterSpacing: '-0.01em', marginBottom: '2px' }}>
                          {mod.title}
                        </div>
                        <div style={{ fontSize: '11px', color: '#71717a', lineHeight: 1.4 }}>
                          {mod.desc}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 3. Payload Format & Execute */}
            <div className="exp-card" style={{ background: '#060606', borderRadius: '10px', padding: '16px 18px', border: '1px solid rgba(255,255,255,0.09)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                <FileArchive size={14} color="#10b981" strokeWidth={1.8} />
                <h3 style={{ fontSize: '13px', fontWeight: '650', color: '#ffffff', fontFamily: sans, letterSpacing: '-0.02em', margin: 0 }}>
                  Payload Format
                </h3>
              </div>

              <div className="exp-grid-4" style={{ gap: '8px', marginBottom: '16px' }}>
                {[
                  { id: 'CSV', icon: FileText, label: 'CSV File', desc: 'Raw Tables' },
                  { id: 'XLSX', icon: FileSpreadsheet, label: 'Excel', desc: 'Multi-Sheet' },
                  { id: 'JSON', icon: FileJson, label: 'JSON Array', desc: 'Dev Matrix' },
                  { id: 'PDF', icon: FileText, label: 'PDF Brief', desc: 'Print / Save' },
                ].map((fmt) => {
                  const isActive = selectedFormat === fmt.id;
                  const Icon = fmt.icon;
                  return (
                    <button
                      type="button"
                      key={fmt.id}
                      onClick={() => setSelectedFormat(fmt.id)}
                      style={{
                        padding: '12px 8px',
                        borderRadius: '8px',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '6px',
                        textAlign: 'center',
                        background: isActive ? '#0a1410' : '#0a0a0a',
                        border: `1px solid ${isActive ? '#10b981' : 'rgba(255,255,255,0.07)'}`,
                        transition: 'all 0.18s ease',
                      }}
                      className={!isActive ? 'mono-hover' : ''}
                    >
                      <Icon size={16} color={isActive ? '#10b981' : '#a1a1aa'} strokeWidth={1.7} />
                      <div>
                        <div style={{ fontSize: '11.5px', fontWeight: '700', color: isActive ? '#ffffff' : '#e4e4e7', fontFamily: sans }}>
                          {fmt.label}
                        </div>
                        <div style={{ fontSize: '9px', color: isActive ? '#10b981' : '#71717a', fontFamily: mono, marginTop: '2px' }}>
                          {fmt.desc}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleExport}
                disabled={selectedModules.length === 0 || exportState !== 'idle'}
                style={{
                  width: '100%',
                  padding: '11px 16px',
                  borderRadius: '8px',
                  border: exportState === 'success' ? '1px solid #10b981' : 'none',
                  cursor: selectedModules.length === 0 ? 'not-allowed' : 'pointer',
                  background:
                    exportState === 'success'
                      ? '#07140f'
                      : exportState === 'idle' && selectedModules.length > 0
                      ? '#10b981'
                      : '#141414',
                  color:
                    exportState === 'success'
                      ? '#10b981'
                      : exportState === 'idle' && selectedModules.length > 0
                      ? '#000000'
                      : '#52525b',
                  fontSize: '12.5px',
                  fontWeight: '700',
                  fontFamily: sans,
                  letterSpacing: '-0.01em',
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'center',
                  gap: '8px',
                  transition: 'all 0.2s ease',
                }}
                className={exportState === 'idle' && selectedModules.length > 0 ? 'btn-execute' : ''}
              >
                {exportState === 'idle' && (
                  <>
                    <Download size={14} strokeWidth={2.2} />
                    {selectedFormat === 'PDF' ? 'Generate Printable PDF Brief' : `Download Live ${selectedFormat} File`}
                  </>
                )}
                {exportState === 'loading' && (
                  <>
                    <RefreshCw size={14} className="spin-anim" />
                    Compiling Verified Telemetry...
                  </>
                )}
                {exportState === 'success' && (
                  <>
                    <CheckCircle2 size={14} strokeWidth={2.2} />
                    Export File Generated
                  </>
                )}
              </button>

              {selectedModules.length === 0 && (
                <div style={{ textAlign: 'center', marginTop: '10px', fontSize: '10.5px', color: '#a1a1aa', fontFamily: mono }}>
                  // Select at least one data module to enable extraction.
                </div>
              )}

              {notice && (
                <div style={{ textAlign: 'center', marginTop: '10px', fontSize: '10.5px', color: '#10b981', fontFamily: mono }}>
                  // {notice}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT: Real Session Export History Log */}
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div
              className="exp-card exp-history-card"
              style={{
                background: '#060606',
                borderRadius: '10px',
                padding: '16px 18px',
                border: '1px solid rgba(255,255,255,0.09)',
                position: 'sticky',
                top: '16px',
                minHeight: '340px',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                <Clock size={14} color="#10b981" strokeWidth={1.8} />
                <h3 style={{ fontSize: '13px', fontWeight: '650', color: '#ffffff', fontFamily: sans, letterSpacing: '-0.02em', margin: 0 }}>
                  Transmission History
                </h3>
              </div>
              <p style={{ fontSize: '11px', color: '#71717a', margin: '0 0 14px 0', fontFamily: sans }}>
                Live files generated during this session — click any row to re-download
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 }}>
                {historyLogs.length === 0 ? (
                  <div
                    style={{
                      margin: 'auto 0',
                      padding: '22px 14px',
                      border: '1px dashed rgba(255,255,255,0.1)',
                      borderRadius: '8px',
                      textAlign: 'center',
                      fontFamily: mono,
                      fontSize: '10px',
                      color: '#71717a',
                      lineHeight: 1.55,
                    }}
                  >
                    {hasLiveScan
                      ? `// Ready to export verified telemetry for ${activeTarget}. Select your format and click Download.`
                      : '// No active scan loaded yet. Run a prompt on the Command Deck, then return here to export.'}
                  </div>
                ) : (
                  historyLogs.map((log) => (
                    <div
                      key={log.id}
                      onClick={() => executeArtifact(log.artifact)}
                      className="mono-hover"
                      style={{
                        background: '#0a0a0a',
                        border: '1px solid rgba(16, 185, 129, 0.25)',
                        borderRadius: '8px',
                        padding: '12px 13px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '11px',
                        transition: 'all 0.18s ease',
                        cursor: 'pointer',
                      }}
                    >
                      <div
                        style={{
                          width: '30px',
                          height: '30px',
                          borderRadius: '7px',
                          background: '#060c09',
                          border: '1px solid rgba(16, 185, 129, 0.35)',
                          color: '#10b981',
                          display: 'flex',
                          justifyContent: 'center',
                          alignItems: 'center',
                          flexShrink: 0,
                        }}
                      >
                        {log.format === 'JSON' ? (
                          <FileJson size={14} />
                        ) : log.format === 'XLSX' ? (
                          <FileSpreadsheet size={14} />
                        ) : (
                          <FileText size={14} />
                        )}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '3px' }}>
                          <span style={{ fontSize: '11.5px', fontWeight: '700', color: '#ffffff', fontFamily: mono, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {log.id} · {log.target}
                          </span>
                          <span style={{ fontSize: '9.5px', color: '#71717a', fontFamily: mono, flexShrink: 0 }}>{log.date}</span>
                        </div>
                        <div style={{ fontSize: '11px', color: '#a1a1aa', marginBottom: '6px' }}>
                          {log.modules} · {log.format}
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: '10px', color: '#71717a', fontFamily: mono }}>{log.size}</span>
                          <span
                            style={{
                              fontSize: '10.5px',
                              color: '#10b981',
                              fontFamily: mono,
                              fontWeight: '700',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                            }}
                            className="download-text"
                          >
                            Download <Download size={11} />
                          </span>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&display=swap');

        @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }

        .spin-anim { animation: spin 1s linear infinite; }
        .btn-execute:hover { transform: translateY(-1px); background: #34d399 !important; }
        .mono-hover:hover { background: #111111 !important; border-color: rgba(16, 185, 129, 0.35) !important; }
        .mono-hover:hover .download-text { color: #34d399 !important; }

        .exp-grid-split { display: grid; grid-template-columns: 1.25fr 0.9fr; }
        .exp-grid-4 { display: grid; grid-template-columns: repeat(4, 1fr); }

        @media (max-width: 1080px) {
          .exp-grid-split { grid-template-columns: 1fr; }
          .exp-history-card { position: static !important; min-height: 180px !important; }
        }
        @media (max-width: 768px) {
          .exp-page-root { padding: 14px 14px 36px 14px !important; }
          .exp-page-inner { gap: 14px !important; }
          .exp-page-header { padding-bottom: 12px !important; }
          .exp-page-title { font-size: 18px !important; }
          .exp-card { padding: 13px 14px !important; }
          .exp-grid-4 { grid-template-columns: repeat(2, 1fr); }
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