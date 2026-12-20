import React, { useState, useMemo, useEffect } from 'react';
import { getAccessToken } from '../lib/supabaseClient';
import { getActivePresetFromStorage, getPreset, resolveModeId } from '../lib/businessPresets';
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
  const [presetState, setPresetState] = useState(() => getActivePresetFromStorage());
  const activePreset = presetState?.preset || getPreset('');
  const activeBusinessName = presetState?.profile?.businessName || '';

  useEffect(() => {
    const syncLocal = () => setPresetState(getActivePresetFromStorage());
    window.addEventListener('storage', syncLocal);
    window.addEventListener('sigma:preset-updated', syncLocal);
    let cancelled = false;
    (async () => {
      try {
        const token = await getAccessToken();
        if (!token || cancelled) return;
        const apiBase = (import.meta?.env?.VITE_API_BASE_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');
        const res = await fetch(`${apiBase}/api/v1/billing/pulse-settings`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok || cancelled) return;
        const data = await res.json().catch(() => ({}));
        const srv = data?.settings;
        if (!srv || cancelled) return;
        const srvMode = srv.business_mode || resolveModeId(srv.business_type);
        if (srvMode) {
          setPresetState((prev) => ({
            profile: prev?.profile?.businessName
              ? { ...prev.profile, businessMode: srvMode }
              : { businessName: srv.business_name || '', businessType: srv.business_type || '', businessMode: srvMode },
            modeId: srvMode,
            preset: getPreset(srvMode),
          }));
        }
      } catch {
        // Keep localStorage fallback offline
      }
    })();
    return () => {
      cancelled = true;
      window.removeEventListener('storage', syncLocal);
      window.removeEventListener('sigma:preset-updated', syncLocal);
    };
  }, []);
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
  const DEFAULT_EXPORT_SECTION_TITLES = {
    velocity: 'Cash Velocity & Liquidity',
    demand: 'Demand & Footfall Telemetry',
    market: 'Market Clearing & Ground Truth',
    actions: 'AI Synthesis & Action Plan',
  };

  const buildStructuredExport = useMemo(() => {
    const fin = scanData?.financial_metrics || {};
    const liveDet = fin.live_deterministic || {};
    const mlProj = fin.ml_projected || {};
    const pricing = fin.pricing_matrix || {};
    const forex = fin.forex_telemetry || {};
    const floatM = liveDet.treasury_float_metrics || {};
    const floatLedger = fin.treasury_float_ledger || {};
    const rawCrowd = scanData?.physical_funnel?.raw_physical_telemetry || {};
    const tempMob = scanData?.temporal_context?.mobile_device_telemetry || {};
    const gateway = scanData?.digital_gateway || {};
    const sgt = scanData?.structural_ground_truth || {};
    const empScope = sgt.empirical_scope || {};
    const scorecard = scanData?.empirical_verification_scorecard || liveDet.empirical_verification_scorecard || {};
    const posTel = scanData?.empirical_pos_receipt_telemetry || {};
    const macroLog = scanData?.macro_logistics || {};
    const zonalCap = scanData?.zonal_capacity || {};
    const marketShare = scanData?.market_share_data || {};
    const ov = scanData?.city_overview || {};
    const rd = scanData?.reality_delta || {};
    const currency = String(fin.local_currency || pricing.currency || 'USD').toUpperCase();

    const trailing7d = Array.isArray(scanData?.historical_metrics?.trailing_7d_chart) ? scanData.historical_metrics.trailing_7d_chart : [];
    const sectors = Array.isArray(pricing.sector_breakdown) ? pricing.sector_breakdown : [];
    const actions = Array.isArray(scanData?.commercial_actions) ? scanData.commercial_actions : [];
    const subBlocks = Array.isArray(sgt.spatial_sub_blocks) ? sgt.spatial_sub_blocks : [];
    const hist = tempMob.observed_hourly_histogram || {};
    const histKeys = Object.keys(hist).map(Number).filter((n) => !Number.isNaN(n)).sort((a, b) => a - b);

    const officialFx = Number(forex.official_spot_rate ?? forex.official_rate ?? 0);
    const effectiveFx = Number(forex.effective_rate ?? forex.street_rate ?? officialFx ?? 1);
    const fxSpreadPct = forex.spread_pct != null ? Number(forex.spread_pct) : (officialFx > 0 ? ((effectiveFx - officialFx) / officialFx) * 100 : 0);
    const peakHourKey = histKeys.reduce((best, h) => (Number(hist[h]) > Number(hist[best] ?? -1) ? h : best), histKeys[0]);
    const peakWindowLabel = peakHourKey != null ? `${String(peakHourKey).padStart(2, '0')}:00 (${hist[peakHourKey]}% occ.)` : 'N/A';

    const flatRows = (obj, prefix) =>
      Object.entries(obj || {})
        .filter(([, v]) => v !== null && v !== undefined && (typeof v !== 'object' || Array.isArray(v)))
        .map(([k, v]) => [
          `${prefix}: ${k.replace(/_/g, ' ')}`,
          Array.isArray(v) ? `${v.length} items` : typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : v,
          typeof v === 'object' ? JSON.stringify(v).slice(0, 120) : '',
        ]);

    const velocityRows = [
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
      ['In-Transit Settlement Float', floatM.in_transit_settlement_float_local ?? floatLedger.in_transit_settlement_float_local ?? 0, currency],
      ['Treasury Ledger TX ID', floatLedger.ledger_tx_id || 'N/A', 'audit ref'],
      ['Official Spot FX Rate', officialFx || 'N/A', `${currency}/USD`],
      ['Effective Street FX Rate', effectiveFx, `${currency}/USD`],
      ['Informal FX Spread', `${fxSpreadPct >= 0 ? '+' : ''}${Number.isFinite(fxSpreadPct) ? fxSpreadPct.toFixed(2) : '0.00'}%`, forex.rate_source || 'street vs official'],
      ['Mapped CICO Nodes', gateway.cico_nodes_count ?? gateway.mapped_cico_nodes ?? 0, 'nodes'],
      ['Switch Latency', gateway.switch_latency_ms ?? gateway.sovereign_switch_latency_ms ?? 0, 'ms'],
      ...flatRows(zonalCap, 'Zonal Capacity'),
    ];

    const trailingRows = trailing7d.map((r) => [
      r.date || r.day || r.label || '',
      r.daily_cashflow_local ?? r.cashflow_local ?? r.volume ?? 0,
      r.hourly_velocity_local ?? 0,
      r.precipitation_mm ?? r.rain_mm ?? 0,
      r.temperature_c ?? r.temp_c ?? '',
    ]);

    const demandRows = [
      ['Hourly Visitors Footfall', liveDet.trading_benchmark_hourly_visitors ?? liveDet.hourly_visitors_footfall ?? 0, 'visitors/hr'],
      ['Live Active Buyers', liveDet.active_buyers_live ?? 0, 'buyers'],
      ['Trading Benchmark Buyers', liveDet.trading_benchmark_active_buyers ?? 0, 'buyers'],
      ['Physical Conversion Rate', liveDet.physical_conversion_rate_pct ?? 0, '%'],
      ['Average Device Dwell Time', rawCrowd.device_dwell_time_minutes ?? 0, 'minutes'],
      ['Perimeter Congestion Ratio', rawCrowd.live_perimeter_congestion_ratio ?? 1, 'x baseline'],
      ['Live Event Pulse Multiplier', tempMob.live_event_pulse_multiplier ?? 1, 'x'],
      ['Observed Peak Window', peakWindowLabel, 'local hour'],
      ['Operating Hours Window', `${empScope.open_hour ?? 8}:00 - ${empScope.close_hour ?? 20}:00`, 'local'],
      ...histKeys.map((h) => [`Hourly Occupancy ${String(h).padStart(2, '0')}:00`, hist[h], '%']),
    ];

    const marketRows = [
      ['Verified Local Stalls', empScope.scoped_active_stalls ?? sgt.physical_merchants ?? sgt.verified_merchants_total ?? 0, 'merchants'],
      ['Permanent Buildings Count', sgt.permanent_buildings_count ?? 'N/A', 'structures'],
      ['Registered Stalls (Complex)', sgt.registered_stalls_complex ?? 'N/A', 'units'],
      ['Total Zone Economic Units', sgt.total_zone_economic_units ?? 'N/A', 'units'],
      ['Geometry Source', sgt.geometry_source || 'N/A', 'spatial'],
      ['OSM Buildings / 2D Footprint', sgt.osm_buildings_count ?? 0, `${sgt.osm_2d_footprint_sqm ?? 0} sqm`],
      ['OSM 3D Gross Floor Area', sgt.osm_3d_gross_floor_sqm ?? 0, 'sqm'],
      ['Overture Places Count', sgt.overture_places_count ?? 0, 'POIs'],
      ['Transit Hubs / Surveillance', sgt.osm_transit_hubs_count ?? 0, `${sgt.osm_surveillance_nodes_count ?? 0} nodes`],
      ['Live Price Coverage', pricing.live_data_coverage_pct ?? 0, '%'],
      ['Verified Price Data Points', pricing.verified_data_points ?? 0, 'listings'],
      ['World Bank PPP Ratio', pricing.world_bank_ppp_price_level_ratio ?? 'N/A', 'index'],
      ...sectors.map((s) => [`Sector: ${s.sector_name}`, s.median_clearing_price_local ?? 0, s.is_empirically_verified ? `VERIFIED (${s.verified_nodes || 0} pts)` : 'CALIBRATED']),
      ...subBlocks.slice(0, 25).map((sb, idx) => [`Sub-Block ${idx + 1}: ${sb.name || sb.label || sb.block_id || 'Zone'}`, sb.merchants_count ?? sb.poi_count ?? sb.share_pct ?? 'N/A', sb.h3_cell || sb.classification || '']),
      ...flatRows(scorecard, 'Verification'),
      ...flatRows(posTel, 'POS Telemetry'),
      ...flatRows(macroLog, 'Macro Logistics'),
      ...flatRows(marketShare, 'Market Share'),
    ];

    const actionRows = [
      ['Macro Thesis', scanData?.deep_analysis_ui?.macro_thesis || 'N/A', 'AI Synthesis'],
      ['Reality Delta Summary', rd.summary || rd.headline || 'N/A', `${rd.max_delta_pct ?? 0}%`],
      ...flatRows(rd, 'Reality Delta'),
      ...actions.map((a, idx) => [
        `Action ${idx + 1}`,
        typeof a === 'string' ? a : a.title || a.action || a.directive || a.headline || '',
        typeof a === 'string' ? 'HIGH' : `${String(a.priority || 'HIGH').toUpperCase()} | ${a.impact || a.category || ''}${a.rationale || a.description ? ` — ${a.rationale || a.description}` : ''}`,
      ]),
    ];

    const expMeta = activePreset?.export || {};
    const executiveSummaryRows = [
      ['Report Mode', activePreset.label, activePreset.group || 'Default'],
      ['Business Profile', activeBusinessName || 'Unassigned / General Scan', activePreset.id],
      ['Executive Focus', expMeta.executive_focus || 'Balanced telemetry brief', 'Streamlined Lens'],
      ['Data Completeness', 'FULL — All corridor telemetry preserved', 'Zero metrics removed'],
      ['Target Corridor', activeTarget, ov.country_code || ''],
      ['H3 Spatial Cell', ov.h3_cell_id || 'N/A', sgt.geometry_source || ''],
      ['Hourly Cash Velocity', liveDet.live_instantaneous_velocity_local ?? 0, `${currency}/hr`],
      ['Projected Daily Cashflow', liveDet.projected_daily_cashflow_local ?? fin.daily_volume ?? 0, currency],
      ['Live Active Buyers', liveDet.active_buyers_live ?? 0, `Conv: ${liveDet.physical_conversion_rate_pct ?? 0}%`],
      ['Observed Peak Window', peakWindowLabel, `Dwell: ${rawCrowd.device_dwell_time_minutes ?? 0} min`],
      ['Perimeter Congestion', `${rawCrowd.live_perimeter_congestion_ratio ?? 1}x`, 'vs baseline'],
      ['Street FX Rate / Spread', effectiveFx, `${fxSpreadPct >= 0 ? '+' : ''}${Number.isFinite(fxSpreadPct) ? fxSpreadPct.toFixed(2) : '0.00'}% spread`],
      ['Average Clearing Ticket', liveDet.average_stall_ticket_local ?? pricing.price ?? 0, `${pricing.live_data_coverage_pct ?? 0}% live coverage`],
      ['Reality Delta Headline', rd.summary || rd.headline || 'N/A', `${rd.max_delta_pct ?? 0}% max delta`],
    ];

    return {
      currency, h3Cell: ov.h3_cell_id || 'N/A', countryCode: ov.country_code || '',
      executiveSummaryRows, velocityRows, trailingRows, demandRows, marketRows, actionRows,
      moduleRowsMap: { velocity: velocityRows, demand: demandRows, market: marketRows, actions: actionRows },
    };
  }, [scanData, activeTarget, activePreset, activeBusinessName]);

  const compileExportArtifact = (format, modules, range) => {
    const slug = activeTarget.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'sigma-telemetry';
    const stamp = new Date().toISOString().slice(0, 10);
    const expMeta = activePreset?.export || {};
    const modeSlug = activePreset?.id || 'general';
    const titleSuffix = expMeta.title_suffix || 'Full Corridor Intelligence Brief';
    const baseModules = ['velocity', 'demand', 'market', 'actions'];
    const modeOrder = Array.isArray(expMeta.module_order) ? expMeta.module_order : baseModules;
    const allOrdered = [...modeOrder, ...baseModules.filter((m) => !modeOrder.includes(m))];
    const primaryModules = allOrdered.filter((m) => modules.includes(m));
    const appendixModules = allOrdered.filter((m) => !modules.includes(m));
    const secTitles = { ...DEFAULT_EXPORT_SECTION_TITLES, ...(expMeta.section_titles || {}) };
    const sheetNames = expMeta.sheet_names || {};

    const rawPayloads = {
      velocity: { velocity: scanData.financial_metrics, trailing_7d: scanData.historical_metrics, digital_gateway: scanData.digital_gateway, zonal_capacity: scanData.zonal_capacity },
      demand: { demand_and_footfall: scanData.physical_funnel, temporal_context: scanData.temporal_context },
      market: { market_and_pricing: scanData.financial_metrics?.pricing_matrix, ground_truth: scanData.structural_ground_truth, reality_delta: scanData.reality_delta, empirical_verification_scorecard: scanData.empirical_verification_scorecard, empirical_pos_receipt_telemetry: scanData.empirical_pos_receipt_telemetry, macro_logistics: scanData.macro_logistics, market_share_data: scanData.market_share_data },
      actions: { commercial_actions: scanData.commercial_actions, deep_analysis_ui: scanData.deep_analysis_ui, dynamic_cards: scanData.dynamic_cards, card_routing_meta: scanData.card_routing_meta },
    };

    if (format === 'JSON') {
      const orderedData = {};
      primaryModules.forEach((m) => { orderedData[m] = rawPayloads[m]; });
      const appendixData = {};
      appendixModules.forEach((m) => { appendixData[m] = rawPayloads[m]; });
      const payload = {
        exported_at: new Date().toISOString(),
        report_title: `1ntegr ${titleSuffix} — ${activeTarget}`,
        target: activeTarget,
        time_horizon: range,
        currency: buildStructuredExport.currency,
        preset: {
          mode_id: modeSlug, label: activePreset.label, group: activePreset.group || 'Default',
          business_name: activeBusinessName || null, executive_focus: expMeta.executive_focus || '',
          decision_lens: expMeta.decision_lens || [], module_order: allOrdered,
          data_completeness: 'full_all_metrics_preserved',
        },
        executive_summary: buildStructuredExport.executiveSummaryRows.map(([k, v, u]) => ({ metric: k, value: v, detail: u })),
        included_modules: primaryModules,
        data: orderedData,
        ...(appendixModules.length > 0 ? { full_telemetry_appendix: appendixData } : {}),
        raw_snapshot_meta: { city_overview: scanData.city_overview, h3_cell_id: buildStructuredExport.h3Cell },
      };
      return { filename: `1ntegr-${modeSlug}-${slug}-${range.toLowerCase()}-${stamp}.json`, mime: 'application/json', content: JSON.stringify(payload, null, 2) };
    }

    if (format === 'CSV') {
      const lines = [
        ['Section', 'Module', 'Metric / Item', 'Value', 'Unit / Detail'].map(csvEscape).join(','),
        ...buildStructuredExport.executiveSummaryRows.map((r) => ['ExecutiveBrief', modeSlug, r[0], r[1], r[2] ?? ''].map(csvEscape).join(',')),
      ];
      const pushMod = (secLabel, m) => {
        (buildStructuredExport.moduleRowsMap[m] || []).forEach((r) => lines.push([secLabel, m, r[0], r[1], r[2] ?? ''].map(csvEscape).join(',')));
        if (m === 'velocity' && buildStructuredExport.trailingRows.length > 0) {
          buildStructuredExport.trailingRows.forEach((r) =>
            lines.push([secLabel, 'trailing_7d', r[0], r[1], `Hourly: ${r[2]} | Rain: ${r[3]}mm | Temp: ${r[4]}C`].map(csvEscape).join(','))
          );
        }
      };
      primaryModules.forEach((m) => pushMod('Primary', m));
      appendixModules.forEach((m) => pushMod('CompleteTelemetryAppendix', m));
      return { filename: `1ntegr-${modeSlug}-${slug}-${range.toLowerCase()}-${stamp}.csv`, mime: 'text/csv;charset=utf-8;', content: `\uFEFF${lines.join('\n')}` };
    }

    if (format === 'XLSX') {
      const makeSheet = (name, headers, rows) => {
        const xmlRows = [
          `<Row>${headers.map((h) => `<Cell><Data ss:Type="String">${xmlEscape(h)}</Data></Cell>`).join('')}</Row>`,
          ...rows.map((r) => `<Row>${r.map((cell) => {
            const isNum = typeof cell === 'number' && Number.isFinite(cell);
            return `<Cell><Data ss:Type="${isNum ? 'Number' : 'String'}">${xmlEscape(cell)}</Data></Cell>`;
          }).join('')}</Row>`),
        ].join('');
        return `<Worksheet ss:Name="${xmlEscape(String(name).slice(0, 31))}"><Table>${xmlRows}</Table></Worksheet>`;
      };
      const sheets = [makeSheet('Executive_Brief', ['Field', 'Value', 'Notes / Context'], buildStructuredExport.executiveSummaryRows)];
      allOrdered.forEach((m) => {
        const baseName = sheetNames[m] || m;
        const headers = m === 'actions' ? ['Type', 'Directive / Synthesis', 'Priority / Impact'] : ['Metric / Item', 'Value', 'Unit / Notes'];
        sheets.push(makeSheet(modules.includes(m) ? baseName : `App_${baseName}`, headers, buildStructuredExport.moduleRowsMap[m] || []));
        if (m === 'velocity' && buildStructuredExport.trailingRows.length > 0) {
          sheets.push(makeSheet('7D_Ledger', ['Date', 'Daily Cashflow', 'Hourly Velocity', 'Rain mm', 'Temp C'], buildStructuredExport.trailingRows));
        }
      });
      const xml = `<?xml version="1.0"?>\n<?mso-application progid="Excel.Sheet"?>\n<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"\n xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">\n${sheets.join('\n')}\n</Workbook>`;
      return { filename: `1ntegr-${modeSlug}-${slug}-${range.toLowerCase()}-${stamp}.xls`, mime: 'application/vnd.ms-excel;charset=utf-8;', content: xml };
    }

    const buildTableHtml = (title, rows) => `<h2>${xmlEscape(title)}</h2><table><thead><tr><th style="width:36%;">Metric / Item</th><th style="width:26%;">Value</th><th>Unit / Context</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${xmlEscape(r[0])}</td><td><strong>${xmlEscape(r[1])}</strong></td><td>${xmlEscape(r[2] ?? '')}</td></tr>`).join('')}</tbody></table>`;
    const buildTrailingHtml = () => buildStructuredExport.trailingRows.length ? `<h2>Trailing 7-Day Daily Cashflow &amp; Weather Ledger</h2><table><thead><tr><th>Date</th><th>Daily Cashflow (${xmlEscape(buildStructuredExport.currency)})</th><th>Hourly Velocity</th><th>Rain (mm)</th><th>Temp (C)</th></tr></thead><tbody>${buildStructuredExport.trailingRows.map((r) => `<tr><td>${xmlEscape(r[0])}</td><td><strong>${xmlEscape(r[1])}</strong></td><td>${xmlEscape(r[2])}</td><td>${xmlEscape(r[3])}</td><td>${xmlEscape(r[4])}</td></tr>`).join('')}</tbody></table>` : '';
    const lensList = (expMeta.decision_lens || []).map((item) => `<li>${xmlEscape(item)}</li>`).join('');
    const primaryHtml = primaryModules.map((m, idx) => `${buildTableHtml(`0${idx + 1} // ${secTitles[m] || m}`, buildStructuredExport.moduleRowsMap[m] || [])}${m === 'velocity' ? buildTrailingHtml() : ''}`).join('');
    const appendixHtml = appendixModules.length > 0 ? `<div class="page-break"></div><div class="appendix-banner">COMPLETE CORRIDOR TELEMETRY APPENDIX — All remaining signals preserved</div>${appendixModules.map((m) => `${buildTableHtml(`Appendix // ${secTitles[m] || m}`, buildStructuredExport.moduleRowsMap[m] || [])}${m === 'velocity' ? buildTrailingHtml() : ''}`).join('')}` : '';

    const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8" /><title>1ntegr ${xmlEscape(titleSuffix)} — ${xmlEscape(activeTarget)}</title><style>
  body { font-family: Inter, -apple-system, BlinkMacSystemFont, sans-serif; color: #111; background: #fff; margin: 36px; line-height: 1.48; }
  .eyebrow { font-family: monospace; font-size: 10px; letter-spacing: 0.14em; text-transform: uppercase; color: #059669; font-weight: 700; margin-bottom: 6px; }
  h1 { font-size: 24px; margin: 0 0 6px 0; letter-spacing: -0.03em; }
  .subtitle { font-size: 13px; color: #333; margin: 0 0 12px 0; }
  .meta { font-family: monospace; font-size: 10.5px; color: #555; border-top: 1px solid #111; border-bottom: 1px solid #ddd; padding: 8px 0; margin-bottom: 18px; }
  .lens-box { background: #f8f9fa; border-left: 3px solid #059669; padding: 12px 16px; margin: 14px 0 22px 0; font-size: 12px; }
  .lens-box ul { margin: 6px 0 0 18px; padding: 0; }
  .appendix-banner { font-family: monospace; font-size: 10.5px; letter-spacing: 0.08em; text-transform: uppercase; background: #111; color: #fff; padding: 8px 12px; margin-bottom: 14px; }
  .page-break { page-break-before: always; margin-top: 28px; }
  h2 { font-size: 11.5px; font-family: monospace; text-transform: uppercase; letter-spacing: 0.08em; border-bottom: 1px solid #ccc; padding-bottom: 5px; margin: 22px 0 8px 0; page-break-after: avoid; }
  table { width: 100%; border-collapse: collapse; font-size: 11.5px; margin-bottom: 10px; }
  th, td { border-bottom: 1px solid #ececec; text-align: left; padding: 6px 6px; vertical-align: top; word-break: break-word; }
  th { font-family: monospace; font-size: 9.5px; color: #555; text-transform: uppercase; background: #fafafa; }
  tr { page-break-inside: avoid; }
</style></head><body>
  <div class="eyebrow">1NTEGR // ${xmlEscape(activePreset.label)} · ${xmlEscape(activePreset.group || 'Default')}</div>
  <h1>${xmlEscape(titleSuffix)}</h1>
  <div class="subtitle"><strong>Corridor:</strong> ${xmlEscape(activeTarget)}${activeBusinessName ? ` &nbsp;|&nbsp; <strong>Business:</strong> ${xmlEscape(activeBusinessName)}` : ''}</div>
  <div class="meta">Horizon: ${xmlEscape(range)} | H3 Cell: ${xmlEscape(buildStructuredExport.h3Cell)} | Currency: ${xmlEscape(buildStructuredExport.currency)} | Mode: ${xmlEscape(modeSlug)} | Completeness: FULL (All Metrics) | Exported: ${xmlEscape(new Date().toLocaleString())}</div>
  <div class="lens-box"><strong>Executive Focus (${xmlEscape(activePreset.label)}):</strong> ${xmlEscape(expMeta.executive_focus || '')}${lensList ? `<ul>${lensList}</ul>` : ''}</div>
  ${buildTableHtml('00 // Executive Summary Snapshot', buildStructuredExport.executiveSummaryRows)}
  ${primaryHtml}
  ${appendixHtml}
</body></html>`;

    return { filename: `1ntegr-${modeSlug}-${slug}-${range.toLowerCase()}-${stamp}.html`, mime: 'text/html;charset=utf-8;', content: html, isPrintablePdf: true };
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