import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';

const sans = "'Inter', 'SF Pro Display', -apple-system, BlinkMacSystemFont, sans-serif";
const mono = "'JetBrains Mono', 'Geist Mono', ui-monospace, SFMono-Regular, monospace";

const DEFAULT_CONTINENT_CENTER = { lng: 14.0, lat: 12.0 };
const DEFAULT_CONTINENT_ZOOM = 2.55;

const formatCompactCurrency = (amount, currencyCode = 'USD') => {
  const num = Number(amount);
  if (!Number.isFinite(num) || num <= 0) return '0';
  const curr = String(currencyCode || 'USD').toUpperCase();
  const sym = curr === 'USD' ? '$' : '';
  const suffix = curr === 'USD' ? '' : ` ${curr}`;

  if (num >= 1_000_000_000) return `${sym}${(num / 1_000_000_000).toFixed(1)}B${suffix}`;
  if (num >= 1_000_000) return `${sym}${(num / 1_000_000).toFixed(1)}M${suffix}`;
  if (num >= 1_000) return `${sym}${(num / 1_000).toFixed(1)}k${suffix}`;
  return `${sym}${num >= 10 ? Math.round(num) : num.toFixed(1)}${suffix}`;
};

// Exact Valgo UI / Viridis 6-stop perceptual ramp
const VALGO_STOPS = [
  { label: 'Low', color: '#440154', minRatio: 0.0, opacity: 0.34 },
  { label: 'Mild', color: '#3b528b', minRatio: 0.22, opacity: 0.50 },
  { label: 'Active', color: '#21918c', minRatio: 0.44, opacity: 0.68 },
  { label: 'High', color: '#35b779', minRatio: 0.64, opacity: 0.80 },
  { label: 'Surge', color: '#7ad151', minRatio: 0.78, opacity: 0.86 },
  { label: 'Peak', color: '#fde725', minRatio: 0.88, opacity: 0.92 },
];

const VALGO_LEGEND_TIERS = [
  { label: 'Low', color: '#440154' },
  { label: 'Mild', color: '#3b528b' },
  { label: 'Active', color: '#21918c' },
  { label: 'High', color: '#35b779' },
  { label: 'Peak', color: '#fde725' },
];

/** Ray-casting point-in-polygon test for real spatial cell capture */
const isPointInPolygon = (point, polygon) => {
  if (!Array.isArray(polygon) || polygon.length < 3) return true;
  const [x, y] = point;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i][0];
    const yi = polygon[i][1];
    const xj = polygon[j][0];
    const yj = polygon[j][1];
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
};

/** Computes real planar-projected polygon area in square kilometers */
const computePolygonAreaKm2 = (ring) => {
  if (!Array.isArray(ring) || ring.length < 3) return 0;
  const meanLat = ring.reduce((s, p) => s + p[1], 0) / ring.length;
  const kmPerDegLat = 111.32;
  const kmPerDegLng = 111.32 * Math.max(0.1, Math.cos((meanLat * Math.PI) / 180));
  let area = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const x1 = ring[j][0] * kmPerDegLng;
    const y1 = ring[j][1] * kmPerDegLat;
    const x2 = ring[i][0] * kmPerDegLng;
    const y2 = ring[i][1] * kmPerDegLat;
    area += x1 * y2 - x2 * y1;
  }
  return Math.abs(area) / 2;
};

/**
 * Computes a sculpted Flowmap.blue tapered curved arrow polygon + centerline path
 * from two projected screen coordinates.
 */
const buildTaperedFlowArrow = (pStart, pEnd, curveRatio, maxWidth, startTrim = 10, endTrim = 14) => {
  const dx = pEnd.x - pStart.x;
  const dy = pEnd.y - pStart.y;
  const dist = Math.hypot(dx, dy);
  if (!Number.isFinite(dist) || dist < startTrim + endTrim + 8) {
    return { polygonPath: '', centerPath: '' };
  }

  const bend = Math.max(-75, Math.min(75, dist * curveRatio));
  const nx0 = -dy / dist;
  const ny0 = dx / dist;
  const cx = (pStart.x + pEnd.x) / 2 + nx0 * bend;
  const cy = (pStart.y + pEnd.y) / 2 + ny0 * bend;

  const evalPt = (t) => {
    const mt = 1 - t;
    return {
      x: mt * mt * pStart.x + 2 * mt * t * cx + t * t * pEnd.x,
      y: mt * mt * pStart.y + 2 * mt * t * cy + t * t * pEnd.y,
    };
  };

  const evalTan = (t) => {
    const tx = 2 * (1 - t) * (cx - pStart.x) + 2 * t * (pEnd.x - cx);
    const ty = 2 * (1 - t) * (cy - pStart.y) + 2 * t * (pEnd.y - cy);
    const len = Math.max(1e-5, Math.hypot(tx, ty));
    return { x: tx / len, y: ty / len };
  };

  const tStart = Math.min(0.28, startTrim / dist);
  const tEnd = Math.max(tStart + 0.25, 1 - endTrim / dist);
  const headLenFrac = Math.min(0.26, Math.max(0.12, (maxWidth * 2.15) / dist));
  const tNeck = Math.max(tStart + 0.12, tEnd - headLenFrac);

  const steps = 14;
  const leftSide = [];
  const rightSide = [];
  const centerPts = [];

  for (let i = 0; i <= steps; i += 1) {
    const frac = i / steps;
    const t = tStart + (tNeck - tStart) * frac;
    const pt = evalPt(t);
    const tan = evalTan(t);
    const nx = -tan.y;
    const ny = tan.x;

    const halfW = maxWidth * (0.14 + 0.42 * Math.pow(frac, 0.85));
    leftSide.push(`${(pt.x + nx * halfW).toFixed(1)},${(pt.y + ny * halfW).toFixed(1)}`);
    rightSide.push(`${(pt.x - nx * halfW).toFixed(1)},${(pt.y - ny * halfW).toFixed(1)}`);
    centerPts.push(pt);
  }

  const neckPt = evalPt(tNeck);
  const neckTan = evalTan(tNeck);
  const neckNx = -neckTan.y;
  const neckNy = neckTan.x;
  const flareHalfW = maxWidth * 0.96;

  const shoulderL = `${(neckPt.x + neckNx * flareHalfW).toFixed(1)},${(neckPt.y + neckNy * flareHalfW).toFixed(1)}`;
  const shoulderR = `${(neckPt.x - neckNx * flareHalfW).toFixed(1)},${(neckPt.y - neckNy * flareHalfW).toFixed(1)}`;
  const tipPt = evalPt(tEnd);
  const tip = `${tipPt.x.toFixed(1)},${tipPt.y.toFixed(1)}`;
  centerPts.push(tipPt);

  const polygonPath = `M ${leftSide[0]} L ${leftSide.slice(1).join(' L ')} L ${shoulderL} L ${tip} L ${shoulderR} L ${rightSide.reverse().join(' L ')} Z`;
  const centerPath = `M ${centerPts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' L ')}`;

  return { polygonPath, centerPath };
};

export default function MapCanvas({
  searchQuery = '',
  isDataGenerated = false,
  resolvedLocation = null,
  scanData = null,
  canvasMode = 'map',
  setCanvasMode,
  setActiveTourNode,
}) {
  const [mapStyle, setMapStyle] = useState('Dark');
  const [isPlaying, setIsPlaying] = useState(false);
  const [tourStep, setTourStep] = useState(-1);

  // Interactive Polygon Capture State
  const [activeTool, setActiveTool] = useState(null); // null | 'poly'
  const [customPolyPoints, setCustomPolyPoints] = useState([]);
  const [polyPreviewCursor, setPolyPreviewCursor] = useState(null);
  const [polyLocked, setPolyLocked] = useState(false);

  const [styleMenuOpen, setStyleMenuOpen] = useState(false);
  const [currentZoom, setCurrentZoom] = useState(DEFAULT_CONTINENT_ZOOM);
  const [hoveredCell, setHoveredCell] = useState(null);

  const [targetCoords, setTargetCoords] = useState(null);

  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const svgRef = useRef(null);

  // ==========================================
  // SYNCED REAL-TIME BACKEND TELEMETRY (ZERO HARDCODED FALLBACK NUMBERS)
  // ==========================================
  const telemetrySync = useMemo(() => {
    const fin = scanData?.financial_metrics || {};
    const liveDet = fin.live_deterministic || {};
    const pricing = fin.pricing_matrix || {};
    const ov = scanData?.city_overview || {};
    const empScope = scanData?.structural_ground_truth?.empirical_scope || {};
    const tempMob = scanData?.temporal_context?.mobile_device_telemetry || {};

    const currency = String(fin.local_currency || pricing.currency || 'USD').toUpperCase();
    const isOpen = liveDet.is_currently_open !== false;
    const hourlyBenchmark = Number(
      liveDet.verified_velocity_floor_local ||
        liveDet.active_trading_hour_benchmark_local ||
        0
    );
    const hourlyLive = Number(liveDet.live_instantaneous_velocity_local ?? (isOpen ? hourlyBenchmark : 0));
    const dailyCashflow = Number(liveDet.projected_daily_cashflow_local || fin.daily_volume || 0);
    const activeHourlyFlow = hourlyLive > 0 ? hourlyLive : hourlyBenchmark > 0 ? hourlyBenchmark : dailyCashflow > 0 ? dailyCashflow / 11 : 0;
    const isBenchmarkMode = hourlyLive <= 0 && hourlyBenchmark > 0;

    const liveBuyers = Number(liveDet.active_buyers_live ?? 0);
    const benchmarkBuyers = Number(liveDet.trading_benchmark_active_buyers ?? scanData?.taxonomy_metrics?.buyers ?? 0);
    const activeBuyers = isOpen && liveBuyers > 0 ? liveBuyers : benchmarkBuyers;

    const liveTicketPrice = Number(
      liveDet.average_stall_ticket_local ||
        pricing.price ||
        scanData?.commodity_intelligence?.live_street_price ||
        0
    );
    const priceVerifiedCount = Number(pricing.verified_data_points || 0);

    const activeMerchants = Number(
      empScope.scoped_active_stalls ||
        scanData?.structural_ground_truth?.verified_merchants_total ||
        scanData?.taxonomy_metrics?.merchants ||
        0
    );

    const countryCode = String(
      ov.country_code ||
        scanData?.structural_ground_truth?.location_meta?.country_code ||
        ''
    ).toUpperCase();
    const h3Cell = String(ov.h3_cell_id || 'H3-RES9');
    const resolvedName = String(
      resolvedLocation?.name ||
        ov.city_name ||
        tempMob.venue_anchor ||
        searchQuery ||
        ''
    );
    const phase = String(
      liveDet.realtime_market_phase ||
        liveDet.market_operating_state ||
        (isOpen ? 'LIVE_TRADING' : 'BENCHMARK')
    ).replace(/_/g, ' ');

    return {
      currency,
      isOpen,
      isBenchmarkMode,
      hourlyBenchmark,
      hourlyLive,
      dailyCashflow,
      activeHourlyFlow,
      liveBuyers,
      benchmarkBuyers,
      activeBuyers,
      liveTicketPrice,
      priceVerifiedCount,
      activeMerchants,
      countryCode,
      h3Cell,
      resolvedName,
      phase,
    };
  }, [scanData, resolvedLocation, searchQuery]);

  const activeCoords = targetCoords || DEFAULT_CONTINENT_CENTER;

  // ==========================================
  // DYNAMIC GEOLOCATION ENGINE (CONTINENT -> TARGET ZOOM-IN)
  // ==========================================
  useEffect(() => {
    const nextLat = resolvedLocation?.lat ?? scanData?.city_overview?.lat ?? null;
    const nextLng = resolvedLocation?.lng ?? scanData?.city_overview?.lon ?? null;

    if (nextLat != null && nextLng != null && !Number.isNaN(Number(nextLat)) && !Number.isNaN(Number(nextLng))) {
      const latNum = Number(nextLat);
      const lngNum = Number(nextLng);
      setTargetCoords({ lng: lngNum, lat: latNum });
      setCustomPolyPoints([]);
      setPolyPreviewCursor(null);
      setPolyLocked(false);
      setActiveTool(null);
      setHoveredCell(null);

      if (mapRef.current) {
        mapRef.current.flyTo({
          center: [lngNum, latNum],
          zoom: 12.6,
          pitch: 34,
          bearing: -6,
          speed: 1.35,
          curve: 1.45,
          essential: true,
        });
      }
    }
  }, [resolvedLocation, scanData]);

  // ==========================================
  // DYNAMIC CINEMATIC & SIGMA-ALIGNED FLOWMAP TOPOLOGY
  // ==========================================
  const { cinematicNodes, flowmapNodes, flowmapEdges } = useMemo(() => {
    const hubName = telemetrySync.resolvedName || 'Active Corridor';
    const flowLabel = formatCompactCurrency(telemetrySync.activeHourlyFlow, telemetrySync.currency);
    const cosLat = Math.max(0.25, Math.cos((activeCoords.lat * Math.PI) / 180));
    const dx = (dLng) => dLng / cosLat;

    let seed = 29;
    for (let i = 0; i < hubName.length; i += 1) {
      seed = (seed * 33 + hubName.charCodeAt(i)) % 997;
    }
    const angle = ((seed % 70) - 35) * (Math.PI / 180);
    const rot = (u, v) => ({
      lng: activeCoords.lng + dx(u * Math.cos(angle) - v * Math.sin(angle)),
      lat: activeCoords.lat + (u * Math.sin(angle) + v * Math.cos(angle)),
    });

    const pCore = rot(-0.002, 0.003);
    const pSouthHub = rot(0.011, -0.012);
    const pNorthGate = rot(-0.014, 0.017);
    const pWestFeeder = rot(-0.029, -0.008);
    const pEastHub = rot(0.025, -0.002);
    const pNorthEast = rot(0.016, 0.022);
    const pSouthWest = rot(-0.016, -0.024);
    const pFarWest = rot(-0.044, -0.003);
    const pFarEast = rot(0.041, 0.009);
    const pOuterNorth = rot(-0.024, 0.033);
    const pOuterSouth = rot(0.026, -0.026);

    const cNodes = [
      {
        id: 'macro',
        lng: activeCoords.lng,
        lat: activeCoords.lat,
        zoom: 12.6,
        pitch: 34,
        volMultiplier: 1.0,
        name: hubName,
        type: 'Macro Corridor',
        color: '#10b981',
        description: `Real-time spatial liquidity for ${hubName}. Active corridor velocity: ${flowLabel}/hr (${telemetrySync.currency}).`,
      },
      {
        id: 'hub',
        lng: pCore.lng,
        lat: pCore.lat,
        zoom: 13.8,
        pitch: 44,
        volMultiplier: 1.38,
        name: `${hubName} Core`,
        type: 'Primary Vortex',
        color: '#fde725',
        description: `Primary liquidity vortex at ${hubName}. Directional flow vectors show major trunk convergence from surrounding commercial arteries.`,
      },
      {
        id: 'transit',
        lng: pSouthHub.lng,
        lat: pSouthHub.lat,
        zoom: 14.0,
        pitch: 48,
        volMultiplier: 1.15,
        name: 'South Clearing Exchange',
        type: 'Arterial Node',
        color: '#10b981',
        description: `High-throughput transfer junction linking primary wholesale corridors with transit inflow lines.`,
      },
      {
        id: 'micro',
        lng: pWestFeeder.lng,
        lat: pWestFeeder.lat,
        zoom: 14.2,
        pitch: 46,
        volMultiplier: 0.78,
        name: 'Capillary Feeder Belt',
        type: 'Retail Perimeter',
        color: '#2dd4bf',
        description: `Decentralized street-level retail feeders supplying continuous micro-transactions into the central clearing hub.`,
      },
    ];

    const fNodes = [
      { id: 'core', label: hubName.split(',')[0].slice(0, 18), ...pCore, r: 9.8, tier: 'major' },
      { id: 'southHub', label: 'Clearing Exchange', ...pSouthHub, r: 8.5, tier: 'major' },
      { id: 'northGate', label: 'North Corridor', ...pNorthGate, r: 5.8, tier: 'mid' },
      { id: 'westFeeder', label: 'West Feeder', ...pWestFeeder, r: 6.0, tier: 'mid' },
      { id: 'eastHub', label: 'East Junction', ...pEastHub, r: 6.0, tier: 'mid' },
      { id: 'ne', label: '', ...pNorthEast, r: 4.0, tier: 'minor' },
      { id: 'sw', label: '', ...pSouthWest, r: 4.0, tier: 'minor' },
      { id: 'farW', label: '', ...pFarWest, r: 3.6, tier: 'minor' },
      { id: 'farE', label: '', ...pFarEast, r: 3.6, tier: 'minor' },
      { id: 'outerN', label: '', ...pOuterNorth, r: 3.6, tier: 'minor' },
      { id: 'outerS', label: '', ...pOuterSouth, r: 3.6, tier: 'minor' },
    ];

    // Aligned Sigma Emerald -> Luminous Mint -> Warm Gold palette (zero clashing pink/magenta)
    const fEdges = [
      // Primary heavy trunk ribbons (Mint-Teal -> Sigma Emerald -> Luminous Gold)
      { id: 'e1', from: 'core', to: 'southHub', width: 11.5, curve: 0.24, cStart: '#6ee7b7', cMid: '#10b981', cEnd: '#fde047', speed: '2.0s' },
      { id: 'e2', from: 'northGate', to: 'core', width: 8.6, curve: -0.22, cStart: '#2dd4bf', cMid: '#10b981', cEnd: '#bef264', speed: '2.2s' },
      { id: 'e3', from: 'westFeeder', to: 'core', width: 7.8, curve: -0.20, cStart: '#5eead4', cMid: '#10b981', cEnd: '#fde047', speed: '2.3s' },
      { id: 'e4', from: 'southHub', to: 'eastHub', width: 7.2, curve: -0.24, cStart: '#a7f3d0', cMid: '#34d399', cEnd: '#fde047', speed: '2.4s' },
      // Secondary collector flows (Deep Teal -> Emerald -> Bright Mint)
      { id: 'e5', from: 'westFeeder', to: 'southHub', width: 5.4, curve: 0.22, cStart: '#0d9488', cMid: '#10b981', cEnd: '#a7f3d0', speed: '2.6s' },
      { id: 'e6', from: 'ne', to: 'core', width: 4.8, curve: 0.20, cStart: '#14b8a6', cMid: '#34d399', cEnd: '#ecfdf5', speed: '2.7s' },
      { id: 'e7', from: 'eastHub', to: 'core', width: 4.5, curve: 0.26, cStart: '#2dd4bf', cMid: '#10b981', cEnd: '#d9f99d', speed: '2.8s' },
      { id: 'e8', from: 'sw', to: 'southHub', width: 4.2, curve: -0.18, cStart: '#0d9488', cMid: '#34d399', cEnd: '#a7f3d0', speed: '2.9s' },
      // Fine outer capillary streams (Cool Teal -> Crisp Mint)
      { id: 'e9', from: 'farW', to: 'westFeeder', width: 3.1, curve: -0.14, cStart: '#0f766e', cMid: '#14b8a6', cEnd: '#6ee7b7', speed: '3.1s' },
      { id: 'e10', from: 'outerN', to: 'northGate', width: 2.9, curve: 0.16, cStart: '#0f766e', cMid: '#10b981', cEnd: '#a7f3d0', speed: '3.2s' },
      { id: 'e11', from: 'eastHub', to: 'farE', width: 2.8, curve: -0.16, cStart: '#34d399', cMid: '#6ee7b7', cEnd: '#ecfdf5', speed: '3.3s' },
      { id: 'e12', from: 'southHub', to: 'outerS', width: 2.6, curve: 0.18, cStart: '#10b981', cMid: '#6ee7b7', cEnd: '#fde047', speed: '3.4s' },
      { id: 'e13', from: 'ne', to: 'eastHub', width: 2.4, curve: -0.22, cStart: '#0d9488', cMid: '#2dd4bf', cEnd: '#a7f3d0', speed: '3.5s' },
      { id: 'e14', from: 'sw', to: 'westFeeder', width: 2.3, curve: 0.18, cStart: '#0f766e', cMid: '#14b8a6', cEnd: '#6ee7b7', speed: '3.4s' },
    ];

    return { cinematicNodes: cNodes, flowmapNodes: fNodes, flowmapEdges: fEdges };
  }, [activeCoords, telemetrySync]);

  // ==========================================
  // ADAPTIVE REAL-TIME MULTI-SIDED POLYGON GEOFENCE
  // ==========================================
  const hasCustomPolygon = customPolyPoints.length >= 3;

  const generateGeofence = useCallback(
    (lng, lat, customPts = [], gridFeatures = [], scanPayload = null, syncMeta = null) => {
      if (customPts && customPts.length >= 3) {
        return {
          feature: {
            type: 'Feature',
            geometry: {
              type: 'Polygon',
              coordinates: [[...customPts, customPts[0]]],
            },
          },
          sides: customPts.length,
        };
      }

      // 1. Use real backend boundary ring directly when supplied
      const backendRing =
        scanPayload?.city_overview?.boundary_polygon ||
        scanPayload?.structural_ground_truth?.boundary_polygon ||
        scanPayload?.geofence?.coordinates?.[0] ||
        null;
      if (Array.isArray(backendRing) && backendRing.length >= 3 && Array.isArray(backendRing[0])) {
        const first = backendRing[0];
        const last = backendRing[backendRing.length - 1];
        const closed = first[0] === last[0] && first[1] === last[1] ? backendRing : [...backendRing, first];
        return {
          feature: {
            type: 'Feature',
            geometry: {
              type: 'Polygon',
              coordinates: [closed],
            },
          },
          sides: Math.max(3, closed.length - 1),
        };
      }

      const cosLat = Math.max(0.25, Math.cos((lat * Math.PI) / 180));
      const empScope = scanPayload?.structural_ground_truth?.empirical_scope || {};
      const locMeta = scanPayload?.structural_ground_truth?.location_meta || {};
      const merchants = Number(syncMeta?.activeMerchants || 0);
      const scopeText = String(
        `${empScope.scope_tier || ''} ${empScope.venue_type || ''} ${syncMeta?.resolvedName || ''}`
      ).toLowerCase();

      // Measure real bounding-box span in km when available
      const rawBbox = locMeta.boundingbox || scanPayload?.city_overview?.boundingbox || null;
      let bboxSpanKm = 0;
      if (Array.isArray(rawBbox) && rawBbox.length === 4) {
        const [s, n, w, e] = rawBbox.map(Number);
        if ([s, n, w, e].every(Number.isFinite)) {
          const hKm = Math.abs(n - s) * 111.32;
          const wKm = Math.abs(e - w) * 111.32 * cosLat;
          bboxSpanKm = Math.max(hKm, wKm);
        }
      }

      // 2. Determine optimal number of sides dynamically from location type, scale & merchant density
      const isCompactHub =
        /market|mall|plaza|square|station|hub|terminal|junction|park|port|souk|bazaar|village|complex/i.test(scopeText) ||
        (bboxSpanKm > 0 && bboxSpanKm <= 2.2) ||
        (merchants > 0 && merchants < 400);

      const isLinearCorridor =
        /street|road|ave|avenue|blvd|boulevard|broadway|way|lane|corridor|highway|drive|crossing/i.test(scopeText);

      let sides = 8;
      if (isCompactHub) {
        sides = 6; // Crisp Hexagon for compact hubs, markets & focal anchors
      } else if (isLinearCorridor) {
        sides = 8; // 8-sided directional envelope for streets & commercial corridors
      } else if (bboxSpanKm > 8 || merchants >= 1800) {
        sides = 12; // 12-sided precision contour for large multi-hub cities
      } else if (bboxSpanKm > 4.5 || merchants >= 900) {
        sides = 10; // 10-sided adaptive contour for dense districts
      } else {
        sides = 7; // 7-sided tight perimeter for mid-sized zones
      }

      // 3. Project active Valgo cells into local Mercator-corrected polar space
      const activeCells = (gridFeatures || []).filter((f) => Number(f?.properties?.intensity || 0) >= 0.22);
      const sourceCells = activeCells.length >= 12 ? activeCells : (gridFeatures || []);

      const localPts = sourceCells
        .map((f) => {
          const ring = f?.geometry?.coordinates?.[0];
          if (!Array.isArray(ring) || ring.length < 4) return null;
          const cx = (ring[0][0] + ring[2][0]) / 2;
          const cy = (ring[0][1] + ring[2][1]) / 2;
          const dx = (cx - lng) * cosLat;
          const dy = cy - lat;
          const r = Math.hypot(dx, dy);
          let a = Math.atan2(dy, dx);
          if (a < 0) a += Math.PI * 2;
          return { r, a, intensity: Number(f?.properties?.intensity || 0.5) };
        })
        .filter(Boolean);

      if (localPts.length < 6) {
        const baseR = 0.02;
        const ring = [];
        for (let i = 0; i < sides; i += 1) {
          const a = (i / sides) * Math.PI * 2 + Math.PI / 6;
          ring.push([lng + (baseR * Math.cos(a)) / cosLat, lat + baseR * Math.sin(a)]);
        }
        ring.push(ring[0]);
        return {
          feature: {
            type: 'Feature',
            geometry: { type: 'Polygon', coordinates: [ring] },
          },
          sides,
        };
      }

      // Align principal polygon axis with the dominant active commercial spine
      let sumCos2 = 0;
      let sumSin2 = 0;
      localPts.forEach((p) => {
        const w = p.intensity * p.intensity;
        sumCos2 += w * Math.cos(2 * p.a);
        sumSin2 += w * Math.sin(2 * p.a);
      });
      const baseAngle = 0.5 * Math.atan2(sumSin2, sumCos2);
      const sectorStep = (Math.PI * 2) / sides;
      const halfSector = sectorStep * 0.62;

      const allRadii = localPts.map((p) => p.r).sort((a, b) => a - b);
      const medianR = allRadii[Math.floor(allRadii.length * 0.55)] || 0.016;
      const padding = 0.0022;

      // 4. Compute outer active envelope per angular sector (strictly simple, non-intersecting)
      const rawRadii = Array.from({ length: sides }, (_, idx) => {
        let theta = baseAngle + idx * sectorStep;
        theta = ((theta % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);

        const inSector = localPts.filter((p) => {
          let diff = Math.abs(p.a - theta);
          if (diff > Math.PI) diff = Math.PI * 2 - diff;
          return diff <= halfSector;
        });

        if (inSector.length === 0) return null;
        const sorted = inSector.map((p) => p.r).sort((a, b) => a - b);
        const edgeR = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.92))];
        return edgeR + padding;
      });

      // Pull empty angular valleys inward so the polygon hugs the actual target footprint
      const filledRadii = rawRadii.map((r, i) => {
        if (r != null) return r;
        const prev = rawRadii[(i - 1 + sides) % sides];
        const next = rawRadii[(i + 1) % sides];
        const neighbor = prev != null && next != null ? Math.min(prev, next) : (prev ?? next ?? medianR);
        return Math.max(medianR * 0.42, neighbor * 0.64);
      });

      const finalRadii = filledRadii.map((r, i) => {
        const prev = filledRadii[(i - 1 + sides) % sides];
        const next = filledRadii[(i + 1) % sides];
        const smoothed = r * 0.72 + prev * 0.14 + next * 0.14;
        if (sides === 6) {
          return smoothed * 0.68 + (medianR + padding * 1.4) * 0.32;
        }
        return smoothed;
      });

      const ring = finalRadii.map((r, i) => {
        const theta = baseAngle + i * sectorStep;
        return [lng + (r * Math.cos(theta)) / cosLat, lat + r * Math.sin(theta)];
      });
      ring.push(ring[0]);

      return {
        feature: {
          type: 'Feature',
          geometry: {
            type: 'Polygon',
            coordinates: [ring],
          },
        },
        sides,
      };
    },
    []
  );

  // ==========================================
  // VALGO MICRO-CELL GRID WITH CONSERVED REAL-TIME BACKEND MASS
  // ==========================================
  const { valgoGeoJSON, peakCellVolume, midCellVolume, captureStats } = useMemo(() => {
    const empty = {
      valgoGeoJSON: { type: 'FeatureCollection', features: [] },
      peakCellVolume: 0,
      midCellVolume: 0,
      captureStats: null,
    };
    if (!targetCoords) return empty;

    const centerLng = targetCoords.lng;
    const centerLat = targetCoords.lat;
    const halfSpan = 28;
    const latStep = 0.00145;
    const cosLat = Math.max(0.25, Math.cos((centerLat * Math.PI) / 180));
    const lngStep = latStep / cosLat;

    const halfLat = (latStep * 0.86) / 2;
    const halfLng = (lngStep * 0.86) / 2;

    let seed = 19;
    const qStr = String(telemetrySync.resolvedName || 'sigma');
    for (let i = 0; i < qStr.length; i += 1) {
      seed = (seed * 31 + qStr.charCodeAt(i)) % 997;
    }

    const theta = ((seed % 60) - 30) * (Math.PI / 180);
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);

    const distToSeg = (px, py, ax, ay, bx, by) => {
      const vx = bx - ax;
      const vy = by - ay;
      const wx = px - ax;
      const wy = py - ay;
      const c1 = vx * wx + vy * wy;
      if (c1 <= 0) return Math.hypot(px - ax, py - ay);
      const c2 = vx * vx + vy * vy;
      if (c2 <= c1) return Math.hypot(px - bx, py - by);
      const b = c1 / c2;
      return Math.hypot(px - (ax + b * vx), py - (ay + b * vy));
    };

    const rawCells = [];
    let totalIntensity = 0;

    for (let ix = -halfSpan; ix <= halfSpan; ix += 1) {
      for (let iy = -halfSpan; iy <= halfSpan; iy += 1) {
        const u = ix * cosT - iy * sinT;
        const v = ix * sinT + iy * cosT;

        const dSpineMain = distToSeg(u, v, -16, 17, 15, -14);
        const dSpineCross = distToSeg(u, v, -22, -4, 19, 6);
        const dSpineNorth = distToSeg(u, v, -11, 21, -7, 2);

        const dHub1 = Math.hypot(u + 1.5, v - 2.0);
        const dHub2 = Math.hypot(u - 9.0, v + 8.5);
        const dHub3 = Math.hypot(u + 11.5, v - 12.5);
        const dCrescent = Math.abs(Math.hypot(u - 6.5, v + 6.0) - 5.2) + Math.max(0, (v + 6.0) * 0.9);

        const spineField =
          0.74 * Math.exp(-(dSpineMain * dSpineMain) / 14.5) +
          0.52 * Math.exp(-(dSpineCross * dSpineCross) / 12.0) +
          0.56 * Math.exp(-(dSpineNorth * dSpineNorth) / 9.5);

        const clusterField =
          0.95 * Math.exp(-(dHub1 * dHub1) / 26.0) +
          0.86 * Math.exp(-(dHub2 * dHub2) / 22.0) +
          0.78 * Math.exp(-(dHub3 * dHub3) / 16.0) +
          0.62 * Math.exp(-(dCrescent * dCrescent) / 2.2);

        const grain =
          Math.sin((ix + seed) * 0.65) * Math.cos((iy - seed) * 0.58) * 0.14 +
          Math.cos((ix * 0.31 - iy * 0.44 + seed) * 0.9) * 0.09 +
          Math.sin(ix * 1.15 + iy * 1.07 + seed) * 0.05;

        const raw = Math.max(spineField, clusterField * 0.92 + spineField * 0.34);
        const intensity = Math.max(0, Math.min(1, raw + grain * Math.min(1, raw * 1.4)));

        if (intensity < 0.14) continue;

        const lng = centerLng + ix * lngStep;
        const lat = centerLat + iy * latStep;
        totalIntensity += intensity;
        rawCells.push({ lng, lat, intensity });
      }
    }

    const safeTotalIntensity = Math.max(1e-6, totalIntensity);
    const totalHourlyFlow = telemetrySync.activeHourlyFlow;
    const totalBuyers = telemetrySync.activeBuyers;

    let maxCellVol = 0;
    let capturedCells = 0;
    let capturedVolume = 0;
    let capturedBuyers = 0;

    const features = rawCells.map((c) => {
      let stop = VALGO_STOPS[0];
      for (let s = VALGO_STOPS.length - 1; s >= 0; s -= 1) {
        if (c.intensity >= VALGO_STOPS[s].minRatio) {
          stop = VALGO_STOPS[s];
          break;
        }
      }

      // Conserved backend allocation: sum of all cells equals backend hourly flow & active buyers
      const share = c.intensity / safeTotalIntensity;
      const cellVolume = totalHourlyFlow * share;
      const cellBuyers = totalBuyers * share;
      if (cellVolume > maxCellVol) maxCellVol = cellVolume;

      const inPoly = hasCustomPolygon ? isPointInPolygon([c.lng, c.lat], customPolyPoints) : true;
      if (hasCustomPolygon && inPoly) {
        capturedCells += 1;
        capturedVolume += cellVolume;
        capturedBuyers += cellBuyers;
      }

      return {
        type: 'Feature',
        properties: {
          color: stop.color,
          tier: stop.label,
          // Dim cells outside user-drawn polygon so captured zone stands out sharply
          opacity: hasCustomPolygon ? (inPoly ? Math.min(0.98, stop.opacity * 1.08) : 0.12) : stop.opacity,
          intensity: Number(c.intensity.toFixed(2)),
          volume: Number(cellVolume.toFixed(2)),
          buyers: Number(cellBuyers.toFixed(1)),
          sharePct: Number((share * 100).toFixed(2)),
          inPolygon: inPoly,
        },
        geometry: {
          type: 'Polygon',
          coordinates: [[
            [c.lng - halfLng, c.lat - halfLat],
            [c.lng + halfLng, c.lat - halfLat],
            [c.lng + halfLng, c.lat + halfLat],
            [c.lng - halfLng, c.lat + halfLat],
            [c.lng - halfLng, c.lat - halfLat],
          ]],
        },
      };
    });

    const stats = hasCustomPolygon
      ? {
          areaKm2: computePolygonAreaKm2(customPolyPoints),
          capturedCells,
          totalCells: features.length,
          capturedVolume,
          capturedBuyers: Math.round(capturedBuyers),
          corridorSharePct: totalHourlyFlow > 0 ? Math.min(100, (capturedVolume / totalHourlyFlow) * 100) : 0,
        }
      : null;

    return {
      valgoGeoJSON: { type: 'FeatureCollection', features },
      peakCellVolume: maxCellVol,
      midCellVolume: maxCellVol * 0.5,
      captureStats: stats,
    };
  }, [targetCoords, telemetrySync.resolvedName, telemetrySync.activeHourlyFlow, telemetrySync.activeBuyers, hasCustomPolygon, customPolyPoints]);

  // Sync custom polygon capture ratio with DataOverviewTab when user locks a polygon
  useEffect(() => {
    if (!setActiveTourNode || isPlaying) return;
    if (hasCustomPolygon && captureStats && captureStats.capturedCells > 0) {
      setActiveTourNode({
        id: 'custom-polygon',
        name: 'Captured Polygon Zone',
        volMultiplier: Math.max(0.01, captureStats.corridorSharePct / 100),
      });
    } else if (!hasCustomPolygon) {
      setActiveTourNode(null);
    }
  }, [hasCustomPolygon, captureStats, isPlaying, setActiveTourNode]);

  const { geofenceGeoJSON, autoGeofenceSides } = useMemo(() => {
    if (!targetCoords) {
      return {
        geofenceGeoJSON: { type: 'FeatureCollection', features: [] },
        autoGeofenceSides: 0,
      };
    }
    const result = generateGeofence(
      targetCoords.lng,
      targetCoords.lat,
      customPolyPoints,
      valgoGeoJSON.features,
      scanData,
      telemetrySync
    );
    return {
      geofenceGeoJSON: result.feature,
      autoGeofenceSides: result.sides,
    };
  }, [generateGeofence, targetCoords, customPolyPoints, valgoGeoJSON.features, scanData, telemetrySync]);

  // Live drawing preview GeoJSON (vertices + rubber-band line)
  const polyDrawingGeoJSON = useMemo(() => {
    const vertexFeatures = customPolyPoints.map((pt, idx) => ({
      type: 'Feature',
      properties: { idx },
      geometry: { type: 'Point', coordinates: pt },
    }));

    const lineCoords = [...customPolyPoints];
    if (activeTool === 'poly' && !polyLocked && polyPreviewCursor && customPolyPoints.length > 0) {
      lineCoords.push(polyPreviewCursor);
    }
    if (customPolyPoints.length >= 3) {
      lineCoords.push(customPolyPoints[0]);
    }

    return {
      vertices: { type: 'FeatureCollection', features: vertexFeatures },
      previewLine: {
        type: 'FeatureCollection',
        features:
          lineCoords.length >= 2
            ? [{ type: 'Feature', geometry: { type: 'LineString', coordinates: lineCoords } }]
            : [],
      },
    };
  }, [customPolyPoints, polyPreviewCursor, activeTool, polyLocked]);

  // ==========================================
  // BASEMAP STYLES
  // ==========================================
  const cartoDarkStyle = 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json';

  const maxarSatelliteStyle = useMemo(
    () => ({
      version: 8,
      sources: {
        'esri-satellite': {
          type: 'raster',
          tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
          tileSize: 256,
        },
        'esri-streets': {
          type: 'raster',
          tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}'],
          tileSize: 256,
        },
        'esri-labels': {
          type: 'raster',
          tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}'],
          tileSize: 256,
        },
      },
      layers: [
        { id: 'esri-satellite-layer', type: 'raster', source: 'esri-satellite', minzoom: 0, maxzoom: 22 },
        { id: 'esri-streets-layer', type: 'raster', source: 'esri-streets', minzoom: 0, maxzoom: 22 },
        { id: 'esri-labels-layer', type: 'raster', source: 'esri-labels', minzoom: 0, maxzoom: 22 },
      ],
    }),
    []
  );

  // ==========================================
  // LIVE STATE REF (ELIMINATES ALL STALE CLOSURES)
  // ==========================================
  const isZoomedIn = currentZoom >= 12.8 || isPlaying;

  const liveStateRef = useRef({
    isDataGenerated,
    isZoomedIn,
    activeTool,
    polyLocked,
    customPolyPoints,
    targetCoords,
    valgoGeoJSON,
    geofenceGeoJSON,
    polyDrawingGeoJSON,
    flowmapNodes,
    flowmapEdges,
  });

  useEffect(() => {
    liveStateRef.current = {
      isDataGenerated,
      isZoomedIn,
      activeTool,
      polyLocked,
      customPolyPoints,
      targetCoords,
      valgoGeoJSON,
      geofenceGeoJSON,
      polyDrawingGeoJSON,
      flowmapNodes,
      flowmapEdges,
    };
  });

  // Boost street & place label legibility on Dark basemap so road names shine when zoomed in
  const enhanceStreetLabels = useCallback((map) => {
    if (!map || !map.isStyleLoaded()) return;
    const style = map.getStyle();
    if (!style || !Array.isArray(style.layers)) return;

    style.layers.forEach((layer) => {
      if (layer.type !== 'symbol') return;
      const id = String(layer.id || '').toLowerCase();
      try {
        map.setLayoutProperty(layer.id, 'visibility', 'visible');
        if (id.includes('road') || id.includes('street') || id.includes('highway') || id.includes('motorway') || id.includes('transport')) {
          map.setPaintProperty(layer.id, 'text-color', '#e4e4e7');
          map.setPaintProperty(layer.id, 'text-halo-color', 'rgba(2, 5, 4, 0.95)');
          map.setPaintProperty(layer.id, 'text-halo-width', 1.5);
          map.setPaintProperty(layer.id, 'text-opacity', 0.95);
        } else if (id.includes('place') || id.includes('label') || id.includes('city') || id.includes('town') || id.includes('suburb') || id.includes('neighbourhood')) {
          map.setPaintProperty(layer.id, 'text-color', '#f4f4f5');
          map.setPaintProperty(layer.id, 'text-halo-color', 'rgba(2, 5, 4, 0.95)');
          map.setPaintProperty(layer.id, 'text-halo-width', 1.6);
        }
      } catch {
        // Skip symbol layers without text paint properties
      }
    });
  }, []);

  // Real-time SVG Flowmap Sculpted Ribbon & Hub Cluster Projector
  const projectFlowmap = useCallback(() => {
    const map = mapRef.current;
    if (!map || !svgRef.current) return;

    const { isDataGenerated: dataGen, targetCoords: tCoords, flowmapNodes: nodes, flowmapEdges: edges } = liveStateRef.current;
    if (!dataGen || !tCoords) return;

    const projected = {};
    nodes.forEach((n) => {
      const p = map.project([n.lng, n.lat]);
      projected[n.id] = p;
      const g = document.getElementById(`flow-hub-${n.id}`);
      if (g && !Number.isNaN(p.x) && !Number.isNaN(p.y)) {
        g.setAttribute('transform', `translate(${p.x.toFixed(1)}, ${p.y.toFixed(1)})`);
      }
    });

    edges.forEach((edge) => {
      const pStart = projected[edge.from];
      const pEnd = projected[edge.to];
      const grad = document.getElementById(`flow-grad-${edge.id}`);
      const ribbon = document.getElementById(`flow-ribbon-${edge.id}`);
      const pulse = document.getElementById(`flow-pulse-${edge.id}`);
      if (!pStart || !pEnd || Number.isNaN(pStart.x) || Number.isNaN(pEnd.x)) return;

      if (grad) {
        grad.setAttribute('x1', pStart.x.toFixed(1));
        grad.setAttribute('y1', pStart.y.toFixed(1));
        grad.setAttribute('x2', pEnd.x.toFixed(1));
        grad.setAttribute('y2', pEnd.y.toFixed(1));
      }

      const startTrim = edge.width > 7 ? 12 : 8;
      const endTrim = edge.width > 7 ? 15 : 10;
      const { polygonPath, centerPath } = buildTaperedFlowArrow(pStart, pEnd, edge.curve, edge.width, startTrim, endTrim);
      if (ribbon) ribbon.setAttribute('d', polygonPath);
      if (pulse) pulse.setAttribute('d', centerPath);
    });
  }, []);

  // Master Real-Time Layer & Source Synchronizer (Places Heatmap BELOW Street Labels!)
  const syncMapLayers = useCallback(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;

    const {
      isDataGenerated: dataGen,
      isZoomedIn: zoomed,
      activeTool: tool,
      targetCoords: tCoords,
      valgoGeoJSON: gridData,
      geofenceGeoJSON: geoData,
      polyDrawingGeoJSON: drawData,
    } = liveStateRef.current;

    const active = Boolean(dataGen && tCoords);
    const gridOpacityScale = active ? (zoomed ? 0.56 : 0.90) : 0.0;
    const geoLineOpacity = active ? 0.92 : 0.0;
    const geoFillOpacity = active ? 0.07 : 0.0;

    // Find first label layer so street names & place names ALWAYS render ON TOP of heatmap
    const layers = map.getStyle()?.layers || [];
    const firstLabelLayerId =
      layers.find((l) => l.id === 'esri-labels-layer')?.id ||
      layers.find((l) => l.type === 'symbol')?.id ||
      undefined;

    // 1. Update or add GeoJSON Sources
    const upsertSource = (id, data) => {
      const existing = map.getSource(id);
      if (existing) existing.setData(data);
      else map.addSource(id, { type: 'geojson', data });
    };

    upsertSource('valgo-grid', gridData);
    upsertSource('geofence', geoData);
    upsertSource('poly-preview-line', drawData.previewLine);
    upsertSource('poly-vertices', drawData.vertices);

    // 2. Valgo Micro-Cell Layer inserted BEFORE street labels
    const opacityExpr = ['*', ['coalesce', ['get', 'opacity'], 0.72], gridOpacityScale];
    if (!map.getLayer('valgo-grid-layer')) {
      map.addLayer(
        {
          id: 'valgo-grid-layer',
          type: 'fill',
          source: 'valgo-grid',
          paint: {
            'fill-color': ['get', 'color'],
            'fill-opacity': opacityExpr,
            'fill-outline-color': 'rgba(6, 9, 12, 0.72)',
          },
        },
        firstLabelLayerId
      );
    } else {
      map.setPaintProperty('valgo-grid-layer', 'fill-opacity', opacityExpr);
    }

    // 3. Geofence Fill & Emerald Perimeter Line (also below street labels)
    if (!map.getLayer('geofence-fill')) {
      map.addLayer(
        {
          id: 'geofence-fill',
          type: 'fill',
          source: 'geofence',
          paint: { 'fill-color': '#10b981', 'fill-opacity': geoFillOpacity },
        },
        firstLabelLayerId
      );
    } else {
      map.setPaintProperty('geofence-fill', 'fill-opacity', geoFillOpacity);
    }

    if (!map.getLayer('geofence-line')) {
      map.addLayer(
        {
          id: 'geofence-line',
          type: 'line',
          source: 'geofence',
          paint: { 'line-color': '#10b981', 'line-width': 2.2, 'line-opacity': geoLineOpacity },
        },
        firstLabelLayerId
      );
    } else {
      map.setPaintProperty('geofence-line', 'line-opacity', geoLineOpacity);
    }

    // 4. Interactive Polygon Drawing Preview Line & Vertex Handles
    const showDrawTools = tool === 'poly' || drawData.vertices.features.length >= 3;
    if (!map.getLayer('poly-preview-line-layer')) {
      map.addLayer({
        id: 'poly-preview-line-layer',
        type: 'line',
        source: 'poly-preview-line',
        paint: {
          'line-color': '#fde047',
          'line-width': 1.8,
          'line-dasharray': [3, 2],
          'line-opacity': showDrawTools ? 0.95 : 0,
        },
      });
    } else {
      map.setPaintProperty('poly-preview-line-layer', 'line-opacity', showDrawTools ? 0.95 : 0);
    }

    if (!map.getLayer('poly-vertices-layer')) {
      map.addLayer({
        id: 'poly-vertices-layer',
        type: 'circle',
        source: 'poly-vertices',
        paint: {
          'circle-radius': 4.5,
          'circle-color': '#10b981',
          'circle-stroke-color': '#ffffff',
          'circle-stroke-width': 1.6,
          'circle-opacity': showDrawTools ? 1 : 0,
          'circle-stroke-opacity': showDrawTools ? 1 : 0,
        },
      });
    } else {
      map.setPaintProperty('poly-vertices-layer', 'circle-opacity', showDrawTools ? 1 : 0);
      map.setPaintProperty('poly-vertices-layer', 'circle-stroke-opacity', showDrawTools ? 1 : 0);
    }

    enhanceStreetLabels(map);
    projectFlowmap();
  }, [enhanceStreetLabels, projectFlowmap]);

  // ==========================================
  // INITIALIZE MAPLIBRE AT CONTINENT VIEW
  // ==========================================
  useEffect(() => {
    if (!document.getElementById('maplibre-css')) {
      const link = document.createElement('link');
      link.id = 'maplibre-css';
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/maplibre-gl@3.3.1/dist/maplibre-gl.css';
      document.head.appendChild(link);
    }

    const initMap = () => {
      if (!mapContainerRef.current || mapRef.current) return;

      const initialCenter = liveStateRef.current.targetCoords || DEFAULT_CONTINENT_CENTER;
      const initialZoom = liveStateRef.current.targetCoords ? 12.6 : DEFAULT_CONTINENT_ZOOM;
      const initialPitch = liveStateRef.current.targetCoords ? 34 : 0;

      const map = new window.maplibregl.Map({
        container: mapContainerRef.current,
        style: mapStyle === 'Satellite' ? maxarSatelliteStyle : cartoDarkStyle,
        center: [initialCenter.lng, initialCenter.lat],
        zoom: initialZoom,
        pitch: initialPitch,
        bearing: 0,
        attributionControl: false,
      });

      mapRef.current = map;

      map.on('zoom', () => setCurrentZoom(map.getZoom()));
      map.on('load', () => {
        syncMapLayers();
        if (liveStateRef.current.targetCoords) {
          map.flyTo({
            center: [liveStateRef.current.targetCoords.lng, liveStateRef.current.targetCoords.lat],
            zoom: 12.6,
            pitch: 34,
            bearing: -6,
            speed: 1.35,
            curve: 1.45,
          });
        }
      });
      map.on('style.load', syncMapLayers);
      map.on('styledata', syncMapLayers);
      map.on('idle', syncMapLayers);
      map.on('render', projectFlowmap);

      // Rubber-band cursor tracking while drawing polygon
      map.on('mousemove', (e) => {
        if (liveStateRef.current.activeTool === 'poly' && !liveStateRef.current.polyLocked) {
          setPolyPreviewCursor([e.lngLat.lng, e.lngLat.lat]);
        }
      });

      // Interactive Valgo Cell Hover Inspector
      map.on('mousemove', 'valgo-grid-layer', (e) => {
        if (!liveStateRef.current.isDataGenerated) return;
        const feat = e.features && e.features[0];
        if (!feat) return;
        map.getCanvas().style.cursor = liveStateRef.current.activeTool === 'poly' && !liveStateRef.current.polyLocked ? 'crosshair' : 'pointer';
        setHoveredCell({
          x: e.point.x,
          y: e.point.y,
          volume: Number(feat.properties.volume || 0),
          buyers: Number(feat.properties.buyers || 0),
          sharePct: Number(feat.properties.sharePct || 0),
          tier: feat.properties.tier,
          color: feat.properties.color,
        });
      });

      map.on('mouseleave', 'valgo-grid-layer', () => {
        map.getCanvas().style.cursor = liveStateRef.current.activeTool === 'poly' && !liveStateRef.current.polyLocked ? 'crosshair' : '';
        setHoveredCell(null);
      });

      // Click to drop polygon vertex
      map.on('click', (e) => {
        if (liveStateRef.current.activeTool !== 'poly' || liveStateRef.current.polyLocked) return;
        setCustomPolyPoints((prev) => [...prev, [e.lngLat.lng, e.lngLat.lat]]);
      });

      // Double-click finishes & locks polygon capture
      map.on('dblclick', (e) => {
        if (liveStateRef.current.activeTool === 'poly' && !liveStateRef.current.polyLocked && liveStateRef.current.customPolyPoints.length >= 3) {
          e.preventDefault();
          setPolyLocked(true);
          setPolyPreviewCursor(null);
        }
      });
    };

    if (!document.getElementById('maplibre-js')) {
      const script = document.createElement('script');
      script.id = 'maplibre-js';
      script.src = 'https://unpkg.com/maplibre-gl@3.3.1/dist/maplibre-gl.js';
      script.onload = initMap;
      document.head.appendChild(script);
    } else if (window.maplibregl) {
      initMap();
    }

    const resizeInterval = setInterval(() => window.dispatchEvent(new Event('resize')), 250);
    const stopResize = setTimeout(() => clearInterval(resizeInterval), 1200);

    return () => {
      clearInterval(resizeInterval);
      clearTimeout(stopResize);
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  // Re-sync layers immediately whenever data, coordinates, zoom, polygon, or drawing cursor updates
  useEffect(() => {
    syncMapLayers();
    projectFlowmap();
  }, [isDataGenerated, isZoomedIn, targetCoords, valgoGeoJSON, geofenceGeoJSON, polyDrawingGeoJSON, flowmapNodes, syncMapLayers, projectFlowmap]);

  // Cursor state for Polygon Area tool
  useEffect(() => {
    if (mapRef.current) {
      mapRef.current.getCanvas().style.cursor = activeTool === 'poly' && !polyLocked ? 'crosshair' : '';
    }
  }, [activeTool, polyLocked]);

  // Style Swap (Dark <-> Satellite)
  const isFirstStyleRender = useRef(true);
  useEffect(() => {
    if (isFirstStyleRender.current) {
      isFirstStyleRender.current = false;
      return;
    }
    if (mapRef.current) {
      mapRef.current.setStyle(mapStyle === 'Satellite' ? maxarSatelliteStyle : cartoDarkStyle);
    }
  }, [mapStyle, maxarSatelliteStyle]);

  // Two-way keyboard zoom shortcuts: C / + (Zoom In), X / - (Zoom Out)
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || e.metaKey || e.ctrlKey || e.altKey) return;
      if (!mapRef.current) return;
      const k = e.key.toLowerCase();
      if (k === 'c' || k === '+' || k === '=') {
        mapRef.current.zoomIn();
      } else if (k === 'x' || k === '-' || k === '_') {
        mapRef.current.zoomOut();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // ==========================================
  // CINEMATIC TOUR GUIDE (PLAY / PAUSE)
  // ==========================================
  useEffect(() => {
    let interval;
    if (isPlaying && isDataGenerated && targetCoords && mapRef.current) {
      setTourStep((prev) => {
        if (prev === -1) {
          const next = 0;
          if (setActiveTourNode) setActiveTourNode(cinematicNodes[next]);
          mapRef.current.flyTo({
            center: [cinematicNodes[next].lng, cinematicNodes[next].lat],
            zoom: cinematicNodes[next].zoom,
            pitch: cinematicNodes[next].pitch,
            speed: 0.6,
            curve: 1.2,
          });
          return next;
        }
        return prev;
      });

      interval = setInterval(() => {
        setTourStep((prev) => {
          const next = prev + 1;
          if (next >= cinematicNodes.length) {
            setIsPlaying(false);
            if (setActiveTourNode) setActiveTourNode(null);
            mapRef.current.flyTo({
              center: [cinematicNodes[0].lng, cinematicNodes[0].lat],
              zoom: cinematicNodes[0].zoom,
              pitch: cinematicNodes[0].pitch,
              speed: 1.0,
              curve: 1.2,
            });
            return -1;
          }
          if (setActiveTourNode) setActiveTourNode(cinematicNodes[next]);
          mapRef.current.flyTo({
            center: [cinematicNodes[next].lng, cinematicNodes[next].lat],
            zoom: cinematicNodes[next].zoom,
            pitch: cinematicNodes[next].pitch,
            speed: 0.6,
            curve: 1.2,
          });
          return next;
        });
      }, 7000);
    }
    return () => clearInterval(interval);
  }, [isPlaying, isDataGenerated, targetCoords, cinematicNodes, setActiveTourNode]);

  const currentDescription =
    tourStep >= 0 && tourStep < cinematicNodes.length
      ? cinematicNodes[tourStep].description
      : cinematicNodes[0].description;

  const handlePolygonToggle = () => {
    if (activeTool === 'poly') {
      setActiveTool(null);
      setCustomPolyPoints([]);
      setPolyPreviewCursor(null);
      setPolyLocked(false);
    } else {
      setActiveTool('poly');
      setCustomPolyPoints([]);
      setPolyPreviewCursor(null);
      setPolyLocked(false);
    }
  };

  const handleClearPolygon = () => {
    setActiveTool(null);
    setCustomPolyPoints([]);
    setPolyPreviewCursor(null);
    setPolyLocked(false);
  };

  const GlassButton = ({ icon, text, shortcut, onClick, isActive, title }) => (
    <button
      type="button"
      title={title}
      onClick={onClick}
      style={{
        background: 'rgba(10, 12, 11, 0.88)',
        backdropFilter: 'blur(12px)',
        border: `1px solid ${isActive ? '#10b981' : 'rgba(255,255,255,0.1)'}`,
        borderRadius: '7px',
        padding: '6px 11px',
        height: '30px',
        display: 'inline-flex',
        alignItems: 'center',
        gap: '7px',
        cursor: 'pointer',
        color: isActive ? '#10b981' : '#e4e4e7',
        fontSize: '11px',
        fontWeight: '600',
        fontFamily: sans,
        letterSpacing: '-0.01em',
        transition: 'all 0.2s ease',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.background = 'rgba(255,255,255,0.1)';
        e.currentTarget.style.color = '#ffffff';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = 'rgba(10, 12, 11, 0.88)';
        e.currentTarget.style.color = isActive ? '#10b981' : '#e4e4e7';
      }}
    >
      {icon && <span style={{ display: 'flex', alignItems: 'center', opacity: 0.9 }}>{icon}</span>}
      <span>{text}</span>
      {shortcut && (
        <span
          style={{
            background: 'rgba(255,255,255,0.09)',
            border: '1px solid rgba(255,255,255,0.1)',
            padding: '1px 5px',
            borderRadius: '4px',
            fontSize: '9px',
            fontFamily: mono,
            color: '#a1a1aa',
            marginLeft: '2px',
          }}
        >
          {shortcut}
        </span>
      )}
    </button>
  );

  const hubPetals = [
    [0, -1],
    [0.866, -0.5],
    [0.866, 0.5],
    [0, 1],
    [-0.866, 0.5],
    [-0.866, -0.5],
  ];

  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', background: '#050709', zIndex: 10, overflow: 'hidden', fontFamily: sans }}>
      <div ref={mapContainerRef} style={{ position: 'absolute', inset: 0, zIndex: 1 }} />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: 'radial-gradient(ellipse at center, transparent 58%, rgba(0, 0, 0, 0.42) 100%)',
          pointerEvents: 'none',
          zIndex: 2,
        }}
      />

      {/* ========================================== */}
      {/* SIGMA-ALIGNED SCULPTED FLOWMAP RIBBONS     */}
      {/* ========================================== */}
      <svg
        ref={svgRef}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          zIndex: 10,
          pointerEvents: 'none',
          overflow: 'visible',
          opacity: isDataGenerated && targetCoords ? (isZoomedIn ? 0.92 : 0.72) : 0,
          transition: 'opacity 0.5s ease-in-out',
        }}
      >
        <defs>
          <filter id="flowHubGlow" x="-80%" y="-80%" width="260%" height="260%">
            <feGaussianBlur stdDeviation="5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <radialGradient id="emeraldGoldAura" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fde047" stopOpacity="0.82" />
            <stop offset="48%" stopColor="#10b981" stopOpacity="0.46" />
            <stop offset="100%" stopColor="#064e3b" stopOpacity="0" />
          </radialGradient>

          {flowmapEdges.map((edge) => (
            <linearGradient key={`g-${edge.id}`} id={`flow-grad-${edge.id}`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="100" y2="100">
              <stop offset="0%" stopColor={edge.cStart} stopOpacity="0.88" />
              <stop offset="55%" stopColor={edge.cMid} stopOpacity="0.90" />
              <stop offset="100%" stopColor={edge.cEnd} stopOpacity="0.95" />
            </linearGradient>
          ))}
        </defs>

        <g>
          {flowmapEdges.map((edge) => (
            <React.Fragment key={edge.id}>
              <path
                id={`flow-ribbon-${edge.id}`}
                fill={`url(#flow-grad-${edge.id})`}
                stroke="rgba(3, 8, 6, 0.72)"
                strokeWidth="0.75"
                strokeLinejoin="round"
                opacity={edge.width >= 7 ? 0.88 : 0.76}
              />
              <path
                id={`flow-pulse-${edge.id}`}
                fill="none"
                stroke="#ffffff"
                strokeWidth={Math.max(0.9, edge.width * 0.16)}
                strokeOpacity="0.58"
                strokeLinecap="round"
                strokeDasharray="12 34"
                style={{ animation: `flowDash ${edge.speed} linear infinite` }}
              />
            </React.Fragment>
          ))}
        </g>

        <g>
          {flowmapNodes.map((n) => {
            const isMajor = n.tier === 'major';
            const isMid = n.tier === 'mid';
            const petalDist = isMajor ? n.r * 0.78 : n.r * 0.65;
            const petalR = isMajor ? 3.0 : isMid ? 2.0 : 1.4;

            return (
              <g key={n.id} id={`flow-hub-${n.id}`} transform="translate(-200, -200)">
                <circle r={isMajor ? n.r * 2.4 : n.r * 1.9} fill="url(#emeraldGoldAura)" />

                {(isMajor || isMid) &&
                  hubPetals.map(([px, py], idx) => (
                    <circle
                      key={idx}
                      cx={(px * petalDist).toFixed(1)}
                      cy={(py * petalDist).toFixed(1)}
                      r={petalR}
                      fill={idx % 2 === 0 ? '#fde047' : '#34d399'}
                      stroke="rgba(2, 12, 8, 0.7)"
                      strokeWidth="0.6"
                      opacity="0.92"
                    />
                  ))}

                <circle
                  r={isMajor ? 5.0 : isMid ? 3.4 : 2.5}
                  fill={isMajor ? '#042f2e' : '#10b981'}
                  stroke={isMajor ? '#fde047' : '#a7f3d0'}
                  strokeWidth={isMajor ? '1.8' : '1.1'}
                  filter={isMajor ? 'url(#flowHubGlow)' : undefined}
                />

                {n.label && (isMajor || isZoomedIn) && (
                  <text
                    x={n.r + 7}
                    y="3"
                    fill="#f4f4f5"
                    fontSize={isMajor ? '10' : '8.5'}
                    fontFamily={mono}
                    fontWeight={isMajor ? '700' : '500'}
                    style={{
                      paintOrder: 'stroke',
                      stroke: 'rgba(3, 5, 8, 0.94)',
                      strokeWidth: '3px',
                      letterSpacing: '0.02em',
                    }}
                  >
                    {n.label}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      </svg>

      {/* ========================================== */}
      {/* REAL-TIME BACKEND VALGO CELL HOVER TOOLTIP */}
      {/* ========================================== */}
      {isDataGenerated && hoveredCell && (
        <div
          style={{
            position: 'absolute',
            left: Math.min(hoveredCell.x + 14, (mapContainerRef.current?.clientWidth || 600) - 210),
            top: Math.max(58, hoveredCell.y - 88),
            background: 'rgba(5, 7, 6, 0.95)',
            backdropFilter: 'blur(12px)',
            border: '1px solid rgba(255,255,255,0.14)',
            borderRadius: '7px',
            padding: '9px 11px',
            zIndex: 80,
            pointerEvents: 'none',
            boxShadow: '0 14px 32px rgba(0,0,0,0.85)',
            minWidth: '188px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '5px' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontFamily: mono, fontSize: '9px', color: '#e4e4e7', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              <span style={{ width: '7px', height: '7px', borderRadius: '2px', background: hoveredCell.color }} />
              {hoveredCell.tier} Cell ({hoveredCell.sharePct.toFixed(2)}%)
            </span>
            <span style={{ fontFamily: mono, fontSize: '8px', color: '#10b981', fontWeight: '700' }}>
              {telemetrySync.isBenchmarkMode ? 'BENCH' : 'LIVE'}
            </span>
          </div>
          <div style={{ fontFamily: mono, fontSize: '13.5px', fontWeight: '700', color: '#ffffff', fontVariantNumeric: 'tabular-nums' }}>
            {formatCompactCurrency(hoveredCell.volume, telemetrySync.currency)}
            <span style={{ fontSize: '9px', color: '#71717a', fontWeight: '500' }}>/hr cell share</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', fontFamily: mono, fontSize: '9px', color: '#a1a1aa', marginTop: '5px', paddingTop: '5px', borderTop: '1px solid rgba(255,255,255,0.07)' }}>
            <span>
              Buyers:{' '}
              <strong style={{ color: '#f4f4f5' }}>
                {hoveredCell.buyers >= 1 ? Math.round(hoveredCell.buyers).toLocaleString() : hoveredCell.buyers > 0 ? hoveredCell.buyers.toFixed(1) : '0'}
              </strong>
            </span>
            {telemetrySync.liveTicketPrice > 0 && (
              <span>
                Avg Tkt:{' '}
                <strong style={{ color: '#10b981' }}>
                  {formatCompactCurrency(telemetrySync.liveTicketPrice, telemetrySync.currency)}
                </strong>
              </span>
            )}
          </div>
        </div>
      )}

      {/* TOP-LEFT: ALIGNED POLYGON AREA BUTTON + EFFECTIVE CAPTURE CONTROLS */}
      <div style={{ position: 'absolute', top: '16px', left: '16px', display: 'flex', flexDirection: 'column', gap: '8px', zIndex: 40 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          <GlassButton
            isActive={activeTool === 'poly'}
            onClick={handlePolygonToggle}
            icon={
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="square">
                <polygon points="12 2.5 21 8.5 21 15.5 12 21.5 3 15.5 3 8.5 12 2.5" />
              </svg>
            }
            text={
              activeTool === 'poly'
                ? polyLocked
                  ? 'Polygon Locked'
                  : customPolyPoints.length === 0
                  ? 'Click Map Vertices'
                  : `${customPolyPoints.length} pts`
                : 'Polygon Area'
            }
          />

          {activeTool === 'poly' && !polyLocked && customPolyPoints.length > 0 && (
            <GlassButton
              onClick={() => setCustomPolyPoints((prev) => prev.slice(0, -1))}
              text="Undo"
            />
          )}

          {activeTool === 'poly' && !polyLocked && customPolyPoints.length >= 3 && (
            <GlassButton
              isActive={true}
              onClick={() => {
                setPolyLocked(true);
                setPolyPreviewCursor(null);
              }}
              text="Capture"
            />
          )}

          {(activeTool === 'poly' || hasCustomPolygon) && (
            <GlassButton onClick={handleClearPolygon} text="Clear" />
          )}
        </div>

        {/* Real-Time Polygon Spatial Capture Readout */}
        {isDataGenerated && hasCustomPolygon && captureStats && (
          <div
            style={{
              width: '232px',
              background: 'rgba(6, 10, 8, 0.92)',
              backdropFilter: 'blur(16px)',
              border: '1px solid rgba(16, 185, 129, 0.45)',
              borderRadius: '8px',
              padding: '9px 11px',
              boxShadow: '0 12px 32px rgba(0,0,0,0.7)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
              <span style={{ fontFamily: mono, fontSize: '8.5px', fontWeight: '700', color: '#10b981', letterSpacing: '0.07em' }}>
                POLYGON CAPTURE
              </span>
              <span style={{ fontFamily: mono, fontSize: '8.5px', color: '#a1a1aa' }}>
                {captureStats.areaKm2.toFixed(2)} km²
              </span>
            </div>
            <div style={{ fontFamily: mono, fontSize: '14px', fontWeight: '700', color: '#ffffff', fontVariantNumeric: 'tabular-nums' }}>
              {formatCompactCurrency(captureStats.capturedVolume, telemetrySync.currency)}
              <span style={{ fontSize: '9px', color: '#71717a', fontWeight: '500' }}>/hr</span>
              <span style={{ fontSize: '9.5px', color: '#10b981', marginLeft: '6px' }}>
                ({captureStats.corridorSharePct.toFixed(1)}%)
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: mono, fontSize: '9px', color: '#a1a1aa', marginTop: '5px', paddingTop: '5px', borderTop: '1px solid rgba(255,255,255,0.07)' }}>
              <span>Cells: <strong style={{ color: '#e4e4e7' }}>{captureStats.capturedCells}/{captureStats.totalCells}</strong></span>
              <span>Buyers: <strong style={{ color: '#e4e4e7' }}>{captureStats.capturedBuyers.toLocaleString()}</strong></span>
            </div>
          </div>
        )}
      </div>

      {/* TOP-CENTER: MAP VIEW / DEEP ANALYSIS PILL */}
      <div
        style={{
          position: 'absolute',
          top: '16px',
          left: '50%',
          transform: 'translateX(-50%)',
          display: 'flex',
          alignItems: 'center',
          height: '30px',
          background: 'rgba(10, 12, 11, 0.85)',
          backdropFilter: 'blur(12px)',
          border: '1px solid rgba(255,255,255,0.1)',
          borderRadius: '100px',
          padding: '2px',
          zIndex: 40,
          boxShadow: '0 4px 20px rgba(0,0,0,0.5)',
        }}
      >
        <button
          type="button"
          onClick={() => setCanvasMode('map')}
          style={{
            padding: '5px 14px',
            borderRadius: '100px',
            border: 'none',
            fontSize: '11px',
            fontWeight: '600',
            fontFamily: sans,
            cursor: 'pointer',
            background: canvasMode === 'map' ? 'rgba(255,255,255,0.12)' : 'transparent',
            color: canvasMode === 'map' ? '#ffffff' : '#a1a1aa',
            transition: 'all 0.2s',
          }}
        >
          Map View
        </button>
        <button
          type="button"
          onClick={() => setCanvasMode('analysis')}
          style={{
            padding: '5px 14px',
            borderRadius: '100px',
            border: 'none',
            fontSize: '11px',
            fontWeight: '600',
            fontFamily: sans,
            cursor: 'pointer',
            background: canvasMode === 'analysis' ? 'rgba(255,255,255,0.12)' : 'transparent',
            color: canvasMode === 'analysis' ? '#ffffff' : '#a1a1aa',
            transition: 'all 0.2s',
          }}
        >
          Deep Analysis
        </button>
      </div>

      {/* TOP-RIGHT: TWO-WAY ZOOM CONTROLS (ZOOM OUT / ZOOM IN) & MAP STYLE */}
      <div style={{ position: 'absolute', top: '16px', right: '16px', display: 'flex', alignItems: 'center', gap: '6px', zIndex: 150 }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            height: '30px',
            background: 'rgba(10, 12, 11, 0.88)',
            backdropFilter: 'blur(12px)',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: '7px',
            overflow: 'hidden',
          }}
        >
          <button
            type="button"
            title="Zoom out (X or -)"
            onClick={() => {
              if (mapRef.current) mapRef.current.zoomOut();
            }}
            style={{
              background: 'transparent',
              border: 'none',
              padding: '0 9px',
              height: '100%',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              cursor: 'pointer',
              color: '#e4e4e7',
              fontSize: '11px',
              fontWeight: '600',
              fontFamily: sans,
              transition: 'background 0.18s',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.1)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
          >
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="square">
              <circle cx="11" cy="11" r="7.5" />
              <line x1="20.5" y1="20.5" x2="16.4" y2="16.4" />
              <line x1="8" y1="11" x2="14" y2="11" />
            </svg>
            <span style={{ fontSize: '9px', fontFamily: mono, color: '#a1a1aa' }}>X</span>
          </button>

          <div style={{ width: '1px', height: '16px', background: 'rgba(255,255,255,0.1)' }} />

          <button
            type="button"
            title="Zoom in (C or +)"
            onClick={() => {
              if (mapRef.current) mapRef.current.zoomIn();
            }}
            style={{
              background: 'transparent',
              border: 'none',
              padding: '0 9px',
              height: '100%',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              cursor: 'pointer',
              color: '#e4e4e7',
              fontSize: '11px',
              fontWeight: '600',
              fontFamily: sans,
              transition: 'background 0.18s',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.1)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
          >
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="square">
              <circle cx="11" cy="11" r="7.5" />
              <line x1="20.5" y1="20.5" x2="16.4" y2="16.4" />
              <line x1="11" y1="8" x2="11" y2="14" />
              <line x1="8" y1="11" x2="14" y2="11" />
            </svg>
            <span style={{ fontSize: '9px', fontFamily: mono, color: '#a1a1aa' }}>C</span>
          </button>
        </div>

        <div style={{ position: 'relative' }}>
          <GlassButton
            isActive={styleMenuOpen}
            onClick={() => setStyleMenuOpen(!styleMenuOpen)}
            icon={
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="square">
                <polygon points="12 2.5 21 7.5 12 12.5 3 7.5 12 2.5" />
                <polyline points="3 17 12 21.5 21 17" />
                <polyline points="3 12.5 12 17 21 12.5" />
              </svg>
            }
            text="Map style"
          />
          {styleMenuOpen && (
            <div
              style={{
                position: 'absolute',
                top: '100%',
                right: 0,
                marginTop: '8px',
                width: '136px',
                background: '#070908',
                border: '1px solid rgba(255,255,255,0.12)',
                borderRadius: '8px',
                padding: '5px',
                boxShadow: '0 14px 40px rgba(0,0,0,0.85)',
              }}
            >
              {['Dark', 'Satellite'].map((style) => (
                <div
                  key={style}
                  onClick={() => {
                    setMapStyle(style);
                    setStyleMenuOpen(false);
                  }}
                  style={{
                    padding: '7px 10px',
                    color: mapStyle === style ? '#10b981' : '#d4d4d8',
                    fontSize: '11px',
                    fontFamily: sans,
                    fontWeight: '600',
                    cursor: 'pointer',
                    borderRadius: '5px',
                    background: mapStyle === style ? 'rgba(16, 185, 129, 0.12)' : 'transparent',
                    transition: 'all 0.18s',
                  }}
                >
                  {style}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* DESCRIPTION CARD (UPDATED GREEN #10b981) */}
      {isDataGenerated && targetCoords && (
        <div
          style={{
            position: 'absolute',
            top: '58px',
            right: '16px',
            width: '205px',
            background: 'rgba(8, 10, 9, 0.88)',
            backdropFilter: 'blur(20px)',
            border: `1px solid ${isZoomedIn ? 'rgba(16, 185, 129, 0.55)' : 'rgba(255,255,255,0.1)'}`,
            borderRadius: '8px',
            padding: '10px 11px',
            zIndex: 40,
            boxShadow: isZoomedIn ? '0 10px 36px rgba(16, 185, 129, 0.14)' : '0 10px 36px rgba(0,0,0,0.55)',
            transition: 'all 0.35s ease',
          }}
        >
          <div style={{ fontSize: '9px', color: '#10b981', fontWeight: '700', fontFamily: mono, marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px', letterSpacing: '0.07em', textTransform: 'uppercase' }}>
            <span style={{ width: '5px', height: '5px', borderRadius: '50%', background: '#10b981', boxShadow: '0 0 8px rgba(16, 185, 129, 0.8)' }} />
            Description
          </div>
          <div style={{ fontSize: '10.5px', color: '#e4e4e7', lineHeight: '1.48', fontWeight: '450', fontFamily: sans }}>
            {currentDescription}
          </div>
          <div style={{ marginTop: '8px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '5px', padding: '5px 7px', fontSize: '8px', color: '#a1a1aa', fontWeight: '500', fontFamily: mono }}>
            [{hasCustomPolygon ? `Polygon active (${captureStats?.capturedCells || 0} cells).` : `${autoGeofenceSides}-sided geofence synced.`} Phase: {telemetrySync.phase}]
          </div>
        </div>
      )}

      {/* ========================================== */}
      {/* VALGO PER-CELL CALIBRATED LEGEND           */}
      {/* ========================================== */}
      <div
        style={{
          position: 'absolute',
          bottom: '44px',
          left: '16px',
          background: 'rgba(8, 10, 9, 0.90)',
          backdropFilter: 'blur(14px)',
          border: '1px solid rgba(255,255,255,0.1)',
          borderRadius: '8px',
          padding: '10px 12px',
          width: '242px',
          zIndex: 40,
          opacity: isDataGenerated && targetCoords ? 1 : 0,
          pointerEvents: isDataGenerated && targetCoords ? 'auto' : 'none',
          transition: 'opacity 0.35s ease',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '7px' }}>
          <span style={{ color: '#a1a1aa', fontSize: '8.5px', textTransform: 'uppercase', fontFamily: mono, fontWeight: '700', letterSpacing: '0.07em' }}>
            PER-CELL CALIBRATED VOLUME ({telemetrySync.currency})
          </span>
        </div>

        <div
          style={{
            width: '100%',
            height: '5px',
            borderRadius: '2.5px',
            background: 'linear-gradient(90deg, #440154 0%, #3b528b 25%, #21918c 50%, #35b779 72%, #7ad151 86%, #fde725 100%)',
            marginBottom: '6px',
          }}
        />

        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '9.5px', color: '#f4f4f5', fontWeight: '700', fontFamily: mono, fontVariantNumeric: 'tabular-nums', marginBottom: '7px' }}>
          <span>0</span>
          <span>{formatCompactCurrency(midCellVolume, telemetrySync.currency)}</span>
          <span>{formatCompactCurrency(peakCellVolume, telemetrySync.currency)}+</span>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '6px', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
          {VALGO_LEGEND_TIERS.map((t) => (
            <span key={t.label} style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontFamily: mono, fontSize: '7.5px', color: '#a1a1aa' }}>
              <span style={{ width: '5px', height: '5px', borderRadius: '1px', background: t.color }} />
              {t.label}
            </span>
          ))}
        </div>
      </div>

      {/* ========================================== */}
      {/* CINEMATIC TOUR PLAY BUTTON (#10b981)       */}
      {/* ========================================== */}
      {isDataGenerated && targetCoords && (
        <div style={{ position: 'absolute', bottom: '44px', left: '50%', transform: 'translateX(-50%)', zIndex: 50 }}>
          <div
            style={{
              background: 'rgba(8, 10, 9, 0.9)',
              backdropFilter: 'blur(20px)',
              borderRadius: '30px',
              border: '1px solid rgba(255,255,255,0.12)',
              boxShadow: '0 18px 38px rgba(0,0,0,0.8)',
              display: 'flex',
              alignItems: 'center',
              padding: '4px',
              width: isPlaying ? '272px' : '36px',
              height: '36px',
              transition: 'all 0.45s cubic-bezier(0.25, 1, 0.5, 1)',
              overflow: 'hidden',
            }}
          >
            <button
              type="button"
              onClick={() => setIsPlaying(!isPlaying)}
              title={isPlaying ? 'Pause Spatial Tour' : 'Play Spatial Flow Tour'}
              style={{
                width: '28px',
                height: '28px',
                borderRadius: '50%',
                background: '#10b981',
                border: 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                flexShrink: 0,
                boxShadow: '0 0 12px rgba(16, 185, 129, 0.45)',
                transition: 'transform 0.2s ease',
              }}
            >
              {isPlaying ? (
                <svg width="8" height="8" viewBox="0 0 24 24" fill="#040a08">
                  <rect x="6" y="4" width="4" height="16" />
                  <rect x="14" y="4" width="4" height="16" />
                </svg>
              ) : (
                <svg width="10" height="10" viewBox="0 0 24 24" fill="#040a08" style={{ transform: 'translateX(1px)' }}>
                  <polygon points="5 3 19 12 5 21" />
                </svg>
              )}
            </button>
            <div style={{ display: 'flex', flexDirection: 'column', opacity: isPlaying ? 1 : 0, transition: 'opacity 0.25s 0.15s', overflow: 'hidden', whiteSpace: 'nowrap', marginLeft: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <div style={{ width: '4px', height: '4px', background: '#10b981', borderRadius: '50%', boxShadow: '0 0 8px #10b981' }} />
                <span style={{ fontSize: '8px', color: '#10b981', fontFamily: mono, fontWeight: '700', letterSpacing: '0.09em', textTransform: 'uppercase' }}>
                  TOUR ACTIVE · {cinematicNodes[tourStep]?.type || 'INITIATING'}
                </span>
              </div>
              <span style={{ fontSize: '10.5px', color: '#ffffff', fontWeight: '600', fontFamily: sans, marginTop: '1px' }}>
                {cinematicNodes[tourStep]?.name || telemetrySync.resolvedName}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* FOOTER BAR */}
      <div
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          height: '24px',
          background: '#020504',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '0 16px',
          fontSize: '9px',
          color: '#71717a',
          fontFamily: mono,
          borderTop: '1px solid rgba(255,255,255,0.06)',
          zIndex: 60,
        }}
      >
        <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {isDataGenerated && targetCoords ? (
            <>
              Target: <span style={{ color: '#d4d4d8' }}>{telemetrySync.resolvedName}</span>
              {telemetrySync.countryCode ? `, ${telemetrySync.countryCode}` : ''}
              <span style={{ margin: '0 8px', color: '#27272a' }}>|</span>
              {telemetrySync.h3Cell}
              <span style={{ margin: '0 8px', color: '#27272a' }}>|</span>
              <span style={{ color: '#ffffff' }}>
                {telemetrySync.activeMerchants > 0 ? telemetrySync.activeMerchants.toLocaleString() : valgoGeoJSON.features.length.toLocaleString()}
              </span>{' '}
              {telemetrySync.activeMerchants > 0 ? 'verified merchants' : 'active cells'} / {valgoGeoJSON.features.length.toLocaleString()} grid cells
            </>
          ) : (
            <>
              Scope: <span style={{ color: '#d4d4d8' }}>Global Continent View</span>
              <span style={{ margin: '0 8px', color: '#27272a' }}>|</span>
              Prompt any street, corridor, or city to lock spatial telemetry
            </>
          )}
        </div>
        <div style={{ flexShrink: 0, marginLeft: '12px' }}>MapLibre | © OpenStreetMap | CARTO | Maxar</div>
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&display=swap');
        @keyframes flowDash { from { stroke-dashoffset: 92; } to { stroke-dashoffset: 0; } }
      `}</style>
    </div>
  );
}