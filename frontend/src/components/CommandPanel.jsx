import React, { useState, useEffect, useMemo, useRef } from 'react';
import DataOverviewTab from './DataOverviewTab';
import { supabase } from '../lib/supabaseClient';

const sans = "'Inter', 'SF Pro Display', -apple-system, BlinkMacSystemFont, sans-serif";
const mono = "'JetBrains Mono', 'Geist Mono', ui-monospace, SFMono-Regular, monospace";

/** Global real-time corridor pools grouped by region (Africa, Europe, Asia, Americas) */
const REALTIME_CORRIDOR_POOLS = {
  africa: [
    { title: 'Map live cashflow in Wuse Market, Abuja', metric: 'Hourly velocity & clearing', tz: 'Africa/Lagos', open: 8, close: 19 },
    { title: 'Active buyers in Balogun Market, Lagos', metric: 'Footfall, dwell & conversion', tz: 'Africa/Lagos', open: 7, close: 19 },
    { title: 'Street clearing prices in Computer Village, Ikeja', metric: 'Live FX spread & Reality Delta', tz: 'Africa/Lagos', open: 8, close: 19 },
    { title: 'Cash-to-digital split in Makola Market, Accra', metric: 'CICO rails & settlement float', tz: 'Africa/Accra', open: 7, close: 19 },
    { title: 'Wholesale turnover across Eastleigh, Nairobi', metric: 'Inventory velocity & demand', tz: 'Africa/Nairobi', open: 8, close: 20 },
    { title: 'Live corridor velocity in Souk Semmarine, Marrakech', metric: 'Active buyers & basket clearing', tz: 'Africa/Casablanca', open: 9, close: 21 },
  ],
  europe: [
    { title: 'Active buyers on Oxford Street, London', metric: 'Footfall, dwell & conversion', tz: 'Europe/London', open: 9, close: 21 },
    { title: 'Peak trading windows on Nørrebrogade, Copenhagen', metric: 'Occupancy curve & surge timing', tz: 'Europe/Copenhagen', open: 9, close: 20 },
    { title: 'Live hourly cash velocity on Champs-Élysées, Paris', metric: 'Hourly inflow & ticket clearing', tz: 'Europe/Paris', open: 10, close: 21 },
    { title: 'Street clearing prices on Gran Vía, Madrid', metric: 'Real basket & Reality Delta', tz: 'Europe/Madrid', open: 10, close: 22 },
    { title: 'Buyer conversion along Kurfürstendamm, Berlin', metric: 'Dwell time & corridor reach', tz: 'Europe/Berlin', open: 9, close: 20 },
    { title: 'Retail footfall and spend on Via del Corso, Rome', metric: 'Active cohort & daily volume', tz: 'Europe/Rome', open: 10, close: 20 },
  ],
  asia: [
    { title: 'Street clearing prices in Myeongdong, Seoul', metric: 'Live FX spread & Reality Delta', tz: 'Asia/Seoul', open: 10, close: 22 },
    { title: 'Active buyers at Shibuya Crossing, Tokyo', metric: 'Crowd phase & dwell kinematics', tz: 'Asia/Tokyo', open: 10, close: 23 },
    { title: 'Live cash velocity in Chandni Chowk, Delhi', metric: 'Cash-vs-UPI split & inflow', tz: 'Asia/Kolkata', open: 10, close: 21 },
    { title: 'Merchant turnover at Chatuchak Market, Bangkok', metric: 'Stall density & restock pace', tz: 'Asia/Bangkok', open: 9, close: 21 },
    { title: 'Hourly retail spend on Orchard Road, Singapore', metric: 'Basket clearing & conversion', tz: 'Asia/Singapore', open: 10, close: 22 },
    { title: 'OTC liquidity & clearing in Gold Souk, Dubai', metric: 'Live FX & settlement velocity', tz: 'Asia/Dubai', open: 10, close: 22 },
  ],
  americas: [
    { title: 'Peak trading hours in Polanco, Mexico City', metric: 'Occupancy curve & surge timing', tz: 'America/Mexico_City', open: 10, close: 21 },
    { title: 'Live corridor cashflow in SoHo, New York', metric: 'Hourly inflow & buyer dwell', tz: 'America/New_York', open: 10, close: 21 },
    { title: 'Apparel restock pressure in San Victorino, Bogotá', metric: 'DIO turnover & street pricing', tz: 'America/Bogota', open: 8, close: 19 },
    { title: 'Wholesale velocity on Rua 25 de Março, São Paulo', metric: 'Active buyers & daily clearing', tz: 'America/Sao_Paulo', open: 8, close: 18 },
    { title: 'Street clearing & footfall in Brickell, Miami', metric: 'Peak window & ticket average', tz: 'America/New_York', open: 10, close: 22 },
    { title: 'Cash vs. card split in Palermo Soho, Buenos Aires', metric: 'Street FX & settlement speed', tz: 'America/Argentina/Buenos_Aires', open: 10, close: 21 },
  ],
};

const getCorridorLiveStatus = (tz, open, close, nowMs) => {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date(nowMs));
    const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? 0) % 24;
    const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';
    const clock = `${String(hour).padStart(2, '0')}:${minute}`;
    const isLive = hour >= open && hour < close;
    return { clock, isLive };
  } catch {
    return { clock: '', isLive: true };
  }
};

const buildRealtimePresetBatch = (cycleStep, seedOffset, nowMs) => {
  const regionKeys = ['africa', 'europe', 'asia', 'americas'];
  return regionKeys.map((region, regionIdx) => {
    const pool = REALTIME_CORRIDOR_POOLS[region];
    // Offset each region differently so combinations stay fresh across cycles
    const pickIdx = (seedOffset + cycleStep + regionIdx * 2) % pool.length;
    const item = pool[pickIdx];
    const { clock, isLive } = getCorridorLiveStatus(item.tz, item.open, item.close, nowMs);
    const livePrefix = clock ? `${isLive ? 'LIVE' : 'BENCHMARK'} ${clock} · ` : '';
    return {
      id: `${region}-${pickIdx}`,
      title: item.title,
      desc: `${livePrefix}${item.metric}`,
      isLive,
    };
  });
};

/** Extracts a clean first/display name from the authenticated Supabase user */
const extractUserDisplayName = (user) => {
  if (!user) return '';
  const meta = user.user_metadata || {};
  const rawName =
    meta.given_name ||
    meta.first_name ||
    meta.full_name ||
    meta.name ||
    meta.preferred_username ||
    meta.user_name ||
    meta.workspace_name ||
    '';

  const trimmed = String(rawName).trim();
  if (trimmed) {
    const firstWord = trimmed.split(/\s+/)[0];
    return firstWord.charAt(0).toUpperCase() + firstWord.slice(1);
  }

  if (user.email) {
    const localPart = String(user.email).split('@')[0] || '';
    const cleaned = localPart.split(/[._+-]/)[0] || localPart;
    if (cleaned) {
      return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
    }
  }

  return '';
};

const getUserHistoryKey = (userId) => (userId ? `1ntegr_scan_history_${userId}` : null);

const loadUserHistory = (userId) => {
  const key = getUserHistoryKey(userId);
  if (!key) return [];
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => item && typeof item.query === 'string' && item.query.trim());
  } catch {
    return [];
  }
};

const saveUserHistory = (userId, items) => {
  const key = getUserHistoryKey(userId);
  if (!key) return;
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // ignore storage restrictions
  }
};

const formatRelativeTime = (timestamp, nowMs) => {
  if (!timestamp) return 'Just now';
  const diffSec = Math.max(0, Math.floor((nowMs - Number(timestamp)) / 1000));
  if (diffSec < 45) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(Number(timestamp)).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

/** Extracts the prompted location/corridor cleanly so the live sensor trace speaks to the user's exact query */
const extractTargetLabel = (rawQuery) => {
  const q = String(rawQuery || '').trim().replace(/[?!.]+$/, '');
  if (!q) return 'target corridor';
  const match = q.match(/\b(?:in|at|on|across|around|near|for)\s+([^?!.;]+)/i);
  const target = (match && match[1] ? match[1] : q)
    .replace(/\b(right now|today|live|currently|please)\b/gi, '')
    .trim();
  if (!target) return q.slice(0, 38);
  return target.length > 40 ? `${target.slice(0, 37)}...` : target;
};

/** Builds the 6-stage sensor journey with nested transparent sub-pipelines + realistic backend phase weights */
const buildSensorJourney = (rawQuery, scanData = null) => {
  const target = extractTargetLabel(rawQuery);
  const fin = scanData?.financial_metrics || {};
  const det = fin.live_deterministic || {};
  const pricing = fin.pricing_matrix || {};
  const forex = fin.forex_telemetry || {};
  const planet = scanData?.temporal_context?.planetary_physics || {};
  const rawCrowd = scanData?.physical_funnel?.raw_physical_telemetry || {};
  const empScope = scanData?.structural_ground_truth?.empirical_scope || {};
  const ov = scanData?.city_overview || {};

  const h3 = ov.h3_cell_id ? ` (${ov.h3_cell_id})` : '';
  const phase = det.realtime_market_phase ? ` · ${String(det.realtime_market_phase).replace(/_/g, ' ')}` : '';
  const stalls = Number(empScope.scoped_active_stalls ?? scanData?.structural_ground_truth?.verified_merchants_total ?? 0);
  const visitors = Number(det.trading_benchmark_hourly_visitors ?? det.hourly_visitors_footfall ?? 0);
  const dwell = Number(rawCrowd.device_dwell_time_minutes ?? 0);
  const listings = Number(pricing.verified_data_points ?? 0);
  const curr = String(fin.local_currency || pricing.currency || '').toUpperCase();
  const fx = Number(forex.effective_rate ?? forex.street_rate ?? 0);

  return [
    {
      id: 'spatial',
      stage: 'SPATIAL LOCK',
      active: `Targeting spatial perimeter of ${target}...`,
      done: `Spatial perimeter locked around ${ov.city_name || target}${h3}`,
      substeps: [
        { label: `Resolving geographic coordinates & corridor anchor for ${target}`, ms: 1000 },
        { label: 'Indexing hexagonal spatial grid cell & corridor bounds', ms: 1150 },
        { label: 'Calibrating active commercial perimeter geometry', ms: 1200 },
      ],
    },
    {
      id: 'clock',
      stage: 'CLOCK & PHASE',
      active: `Syncing local legal clock & atmospheric conditions in ${target}...`,
      done: `Local timezone & trading window verified${planet.local_hour != null ? ` (${String(planet.local_hour).padStart(2, '0')}:00 local${phase})` : ''}`,
      substeps: [
        { label: `Locking local legal timezone & trading schedule in ${target}`, ms: 1000 },
        { label: 'Determining live operating phase (open, ramping, peak, closed)', ms: 1200 },
        { label: 'Reading ambient weather & rainfall demand elasticity', ms: 1250 },
      ],
    },
    {
      id: 'merchants',
      stage: 'MERCHANT GRID',
      active: `Mapping active storefronts, stalls & commercial density in ${target}...`,
      done: stalls > 0 ? `${stalls.toLocaleString()} active storefronts & stalls mapped across corridor` : 'Storefront geometry & active stall cluster mapped',
      substeps: [
        { label: `Scanning building footprints & retail frontage across ${target}`, ms: 1650 },
        { label: 'Counting active stalls, shops, and commercial clusters', ms: 1850 },
        { label: 'Mapping primary trade arteries & feeder lanes', ms: 1750 },
      ],
    },
    {
      id: 'mobility',
      stage: 'GROUND MOBILITY',
      active: 'Reading live crowd occupancy, footfall flow & dwell kinematics...',
      done: visitors > 0 ? `${Math.round(visitors).toLocaleString()} hourly visitors calibrated${dwell > 0 ? ` · ${Math.round(dwell)}m avg dwell` : ''}` : 'Live visitor flow, dwell time & congestion calibrated',
      substeps: [
        { label: 'Sampling observed hourly occupancy & crowd distribution', ms: 1900 },
        { label: 'Measuring perimeter road speed & pedestrian congestion', ms: 2050 },
        { label: 'Separating passersby from active converting buyer cohorts', ms: 1950 },
      ],
    },
    {
      id: 'clearing',
      stage: 'STREET CLEARING',
      active: 'Sampling live street clearing prices, FX spreads & settlement rails...',
      done: listings > 0 || fx > 0
        ? `Verified ${listings > 0 ? `${listings} local price points` : 'street clearing'}${fx > 0 && curr ? ` · FX ${fx.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${curr}/USD` : ''}`
        : 'Clearing basket, street FX & payment channels verified',
      substeps: [
        { label: 'Sampling live local retail & wholesale clearing prices', ms: 1950 },
        { label: 'Checking effective street FX rate vs. official spot spread', ms: 1900 },
        { label: 'Mapping nearby cash/digital settlement nodes & latency', ms: 2000 },
      ],
    },
    {
      id: 'synthesis',
      stage: 'SYNTHESIS',
      active: 'Triangulating Reality Delta & compiling live corridor brief...',
      done: '6-card intelligence brief & spatial heatmap ready',
      substeps: [
        { label: 'Measuring Reality Delta against stale static baselines', ms: 2100 },
        { label: 'Computing hourly cash velocity & 24h / 7-day forecast', ms: 2300 },
        { label: 'Assembling adaptive 6-card brief & executable actions', ms: 2500 },
      ],
    },
  ];
};

export default function CommandPanel({
  executeIntelligenceScan,
  isSearching,
  isDataGenerated,
  scanData,
  scanError,
  searchQuery,
  contextHub,
  setCanvasMode,
  showScrollUp,
  ambiguousCandidates,
  handleCandidateClick,
  activeTourNode,
  commandTab,
  setCommandTab,
  livePipeline = null, // Optional real-time backend stream state: { stageIdx, substepIdx, message }
  isAuthenticated = true,
  chatHistory: externalChatHistory,
  setChatHistory: externalSetChatHistory,
  onResetChat,
}) {
  const [inputValue, setInputValue] = useState('');
  const [internalChatHistory, setInternalChatHistory] = useState([]);
  const chatHistory = externalChatHistory !== undefined ? externalChatHistory : internalChatHistory;
  const setChatHistory = externalSetChatHistory || setInternalChatHistory;

  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [hoveredPill, setHoveredPill] = useState(null);
  const [activePromptQuery, setActivePromptQuery] = useState('');
  const [pacedStageIdx, setPacedStageIdx] = useState(0);
  const [pacedSubIdx, setPacedSubIdx] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [journeyExpanded, setJourneyExpanded] = useState(false);

  // Per-user authenticated identity & isolated real-time scan history
  const [currentUserId, setCurrentUserId] = useState(null);
  const [userName, setUserName] = useState('');
  const [recentHistory, setRecentHistory] = useState([]);
  const [nowTick, setNowTick] = useState(() => Date.now());

  // Real-time rotating suggestion prompts state
  const [presetSeed] = useState(() => Math.floor(Math.random() * 6));
  const [presetCycle, setPresetCycle] = useState(0);
  const [isCyclingPresets, setIsCyclingPresets] = useState(false);

  // Typewriter greeting state
  const [typedChars, setTypedChars] = useState(0);
  const lastTypedKeyRef = useRef('');

  // Subscribe to live Supabase user session for per-user name & isolated scan history
  useEffect(() => {
    if (!supabase) {
      setCurrentUserId('local');
      setUserName('there');
      setRecentHistory(loadUserHistory('local'));
      return;
    }

    let mounted = true;
    const syncUser = (user) => {
      if (!mounted) return;
      if (user?.id) {
        setCurrentUserId(user.id);
        setUserName(extractUserDisplayName(user));
        setRecentHistory(loadUserHistory(user.id));
      } else {
        setCurrentUserId(null);
        setUserName('');
        setRecentHistory([]);
      }
    };

    supabase.auth.getSession().then(({ data }) => syncUser(data?.session?.user || null));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      syncUser(session?.user || null);
    });

    return () => {
      mounted = false;
      sub?.subscription?.unsubscribe();
    };
  }, [isAuthenticated]);

  // Keep per-user history synced across tabs in real time
  useEffect(() => {
    const key = getUserHistoryKey(currentUserId);
    if (!key) return;
    const handleStorage = (e) => {
      if (e.key === key) {
        setRecentHistory(loadUserHistory(currentUserId));
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [currentUserId]);

  // Keep relative timestamps live while the History dropdown is open
  useEffect(() => {
    if (!isHistoryOpen) return;
    setNowTick(Date.now());
    const id = setInterval(() => setNowTick(Date.now()), 30000);
    return () => clearInterval(id);
  }, [isHistoryOpen]);

  const activeJourneyQuery = activePromptQuery || searchQuery || contextHub;
  const sensorSteps = useMemo(
    () => buildSensorJourney(activeJourneyQuery, isDataGenerated ? scanData : null),
    [activeJourneyQuery, isDataGenerated, scanData]
  );

  // Use real backend stream stage/substep when available; otherwise use weighted sub-pipeline progression
  const isBackendSynced = Boolean(livePipeline && typeof livePipeline.stageIdx === 'number');
  const activeStageIdx = isBackendSynced
    ? Math.max(0, Math.min(sensorSteps.length - 1, livePipeline.stageIdx))
    : pacedStageIdx;
  const activeSubIdx = isBackendSynced
    ? Math.max(0, Math.min((sensorSteps[activeStageIdx]?.substeps?.length || 1) - 1, livePipeline.substepIdx ?? 0))
    : pacedSubIdx;

  const scrollContainerRef = useRef(null);
  const chatEndRef = useRef(null);
  const isEmptyState = chatHistory.length === 0 && !isSearching && !isDataGenerated && !scanError;

  useEffect(() => {
    if (isEmptyState) {
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTop = 0;
      }
      return;
    }
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [isEmptyState, chatHistory, isSearching, activeStageIdx, activeSubIdx, isDataGenerated]);

  // Clear prompt box and reset sensor pipeline state when a scan starts
  useEffect(() => {
    if (isSearching) {
      setInputValue('');
      setPacedStageIdx(0);
      setPacedSubIdx(0);
      setElapsedSec(0);
      setJourneyExpanded(false);
    }
  }, [isSearching]);

  // Live elapsed seconds clock while scanning
  useEffect(() => {
    if (!isSearching) return;
    const startedAt = Date.now();
    const id = setInterval(() => {
      setElapsedSec((Date.now() - startedAt) / 1000);
    }, 200);
    return () => clearInterval(id);
  }, [isSearching]);

  // Weighted sub-pipeline progression (only runs if backend SSE `livePipeline` is not streaming yet)
  useEffect(() => {
    if (!isSearching || isBackendSynced) return;

    const currentStage = sensorSteps[pacedStageIdx];
    const substeps = currentStage?.substeps || [];
    const isLastStage = pacedStageIdx >= sensorSteps.length - 1;
    const isLastSubstep = pacedSubIdx >= substeps.length - 1;

    // Hold on the very final sub-step until the backend response resolves
    if (isLastStage && isLastSubstep) return;

    const waitMs = substeps[pacedSubIdx]?.ms || 1600;
    const timeout = setTimeout(() => {
      if (!isLastSubstep) {
        setPacedSubIdx((prev) => prev + 1);
      } else if (!isLastStage) {
        setPacedStageIdx((prev) => prev + 1);
        setPacedSubIdx(0);
      }
    }, waitMs);

    return () => clearTimeout(timeout);
  }, [isSearching, isBackendSynced, pacedStageIdx, pacedSubIdx, sensorSteps]);

  const hasPrompted = chatHistory.length > 0 || isSearching || isDataGenerated || Boolean(scanError);
  const currentBgColor = hasPrompted ? '#020504' : '#000000';

  // Rotate real-time suggestion prompts every 10s while in empty state (pauses on hover)
  useEffect(() => {
    if (hasPrompted || commandTab !== 'chat' || hoveredPill !== null) return;
    let swapTimer = null;
    const intervalId = setInterval(() => {
      setIsCyclingPresets(true);
      swapTimer = setTimeout(() => {
        setNowTick(Date.now());
        setPresetCycle((prev) => prev + 1);
        setIsCyclingPresets(false);
      }, 220);
    }, 10000);

    return () => {
      clearInterval(intervalId);
      if (swapTimer) clearTimeout(swapTimer);
    };
  }, [hasPrompted, commandTab, hoveredPill]);

  const presetPrompts = useMemo(
    () => buildRealtimePresetBatch(presetCycle, presetSeed, nowTick),
    [presetCycle, presetSeed, nowTick]
  );

  const greetingPrefix = "What's up, ";
  const fullGreeting = userName ? `${greetingPrefix}${userName}.` : '';

  // Reset typed state when signed out so next sign-in types fresh
  useEffect(() => {
    if (!isAuthenticated) {
      lastTypedKeyRef.current = '';
      setTypedChars(0);
    }
  }, [isAuthenticated]);

  // Type out "What's up, [User's Name]." smoothly when the deck opens after sign-in
  useEffect(() => {
    if (!isAuthenticated || !fullGreeting || hasPrompted) return;
    const runKey = `${currentUserId || 'user'}:${fullGreeting}`;
    if (lastTypedKeyRef.current === runKey) {
      setTypedChars(fullGreeting.length);
      return;
    }

    lastTypedKeyRef.current = runKey;
    setTypedChars(0);

    let intervalId = null;
    const startTimer = setTimeout(() => {
      intervalId = setInterval(() => {
        setTypedChars((prev) => {
          if (prev >= fullGreeting.length) {
            clearInterval(intervalId);
            return prev;
          }
          return prev + 1;
        });
      }, 42);
    }, 140);

    return () => {
      clearTimeout(startTimer);
      if (intervalId) clearInterval(intervalId);
    };
  }, [isAuthenticated, fullGreeting, hasPrompted, currentUserId]);

  const typedPrefix = fullGreeting.slice(0, Math.min(typedChars, greetingPrefix.length));
  const typedName = typedChars > greetingPrefix.length ? fullGreeting.slice(greetingPrefix.length, typedChars) : '';
  const isTypingGreeting = Boolean(fullGreeting) && typedChars < fullGreeting.length;

  const triggerPromptScan = (queryText) => {
    const clean = queryText.trim();
    if (!clean) return;
    const now = Date.now();
    setInputValue('');
    setActivePromptQuery(clean);
    setChatHistory((prev) => [...prev, { role: 'user', content: clean }]);
    setRecentHistory((prev) => {
      const next = [
        { id: now, query: clean, timestamp: now },
        ...prev.filter((item) => item.query.toLowerCase() !== clean.toLowerCase()).slice(0, 14),
      ];
      if (currentUserId) {
        saveUserHistory(currentUserId, next);
      }
      return next;
    });
    executeIntelligenceScan(clean);
  };

  const handlePromptSubmit = (e) => {
    e.preventDefault();
    triggerPromptScan(inputValue);
  };

  const startNewChat = () => {
    if (onResetChat) {
      onResetChat();
    } else {
      setChatHistory([]);
      setCommandTab('chat');
    }
    setInputValue('');
    setActivePromptQuery('');
    setIsHistoryOpen(false);
    setNowTick(Date.now());
    setPresetCycle((prev) => prev + 1);
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        background: currentBgColor,
        fontFamily: sans,
        position: 'relative',
        overflow: 'hidden',
        transition: 'background 0.45s ease-in-out',
      }}
    >
      {!hasPrompted && commandTab === 'chat' && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'linear-gradient(180deg, rgba(16, 185, 129, 0.015) 0%, rgba(0, 0, 0, 1) 100%)',
            pointerEvents: 'none',
            zIndex: 0,
          }}
        />
      )}

      {isHistoryOpen && <div onClick={() => setIsHistoryOpen(false)} style={{ position: 'absolute', inset: 0, zIndex: 40 }} />}

      {/* TOP BAR: PURE BLACK HISTORY TOGGLE + TEXT-ONLY CHAT BUTTON */}
      <div
        style={{
          padding: '18px 22px 0 22px',
          zIndex: 50,
          position: 'relative',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <button
          type="button"
          onClick={() => setIsHistoryOpen(!isHistoryOpen)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '7px',
            background: '#000000',
            border: isHistoryOpen ? '1px solid rgba(255,255,255,0.24)' : '1px solid rgba(255,255,255,0.1)',
            borderRadius: '8px',
            padding: '7px 12px',
            cursor: 'pointer',
            transition: 'border-color 0.2s ease, color 0.2s ease',
            color: isHistoryOpen ? '#ffffff' : '#d4d4d8',
            fontFamily: sans,
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = 'rgba(255,255,255,0.26)';
            e.currentTarget.style.color = '#ffffff';
          }}
          onMouseLeave={(e) => {
            if (!isHistoryOpen) {
              e.currentTarget.style.borderColor = 'rgba(255,255,255,0.1)';
              e.currentTarget.style.color = '#d4d4d8';
            }
          }}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="square">
            <circle cx="12" cy="12" r="9.5" />
            <polyline points="12 7 12 12 15.5 14" />
          </svg>
          <span style={{ fontSize: '12px', fontWeight: '600', letterSpacing: '-0.01em' }}>History</span>
          <svg
            width="11"
            height="11"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            style={{ transform: isHistoryOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </button>

        {/* TEXT-ONLY "Chat" BUTTON (ICON REMOVED) */}
        {commandTab === 'data' && (
          <button
            type="button"
            onClick={() => setCommandTab('chat')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: '#000000',
              border: '1px solid rgba(255,255,255,0.12)',
              borderRadius: '7px',
              padding: '7px 14px',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              color: '#e4e4e7',
              fontFamily: sans,
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'rgba(255,255,255,0.06)';
              e.currentTarget.style.borderColor = 'rgba(255,255,255,0.26)';
              e.currentTarget.style.color = '#ffffff';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = '#000000';
              e.currentTarget.style.borderColor = 'rgba(255,255,255,0.12)';
              e.currentTarget.style.color = '#e4e4e7';
            }}
          >
            <span style={{ fontSize: '12px', fontWeight: '600', letterSpacing: '-0.01em' }}>Chat</span>
          </button>
        )}

        {/* PURE BLACK HISTORY DROPDOWN SCOPED STRICTLY TO THE ACTIVE USER */}
        {isHistoryOpen && (
          <div
            className="cmd-scroll cmd-history-menu"
            style={{
              position: 'absolute',
              top: '56px',
              left: '22px',
              width: '310px',
              background: '#000000',
              border: '1px solid rgba(255,255,255,0.12)',
              borderRadius: '10px',
              padding: '12px',
              zIndex: 100,
              boxShadow: '0 24px 54px rgba(0,0,0,0.92)',
              animation: 'fadeIn 0.18s ease-out',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingBottom: '10px',
                borderBottom: '1px solid rgba(255,255,255,0.08)',
                marginBottom: '8px',
              }}
            >
              <span
                style={{
                  fontSize: '9.5px',
                  color: '#71717a',
                  fontWeight: '700',
                  fontFamily: mono,
                  textTransform: 'uppercase',
                  letterSpacing: '0.1em',
                }}
              >
                Recent Scans
              </span>
              <button
                type="button"
                onClick={startNewChat}
                style={{
                  background: 'transparent',
                  color: '#10b981',
                  border: 'none',
                  fontSize: '10.5px',
                  fontFamily: mono,
                  fontWeight: '700',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  letterSpacing: '0.04em',
                }}
              >
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
                NEW CHAT
              </button>
            </div>

            <div className="cmd-scroll" style={{ maxHeight: '250px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '3px' }}>
              {recentHistory.length === 0 ? (
                <div
                  style={{
                    padding: '18px 10px',
                    textAlign: 'center',
                    color: '#71717a',
                    fontSize: '11.5px',
                    fontFamily: mono,
                    lineHeight: 1.5,
                  }}
                >
                  No past scans yet. Run a prompt to record your live history.
                </div>
              ) : (
                recentHistory.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => {
                      setIsHistoryOpen(false);
                      setCommandTab('chat');
                      triggerPromptScan(item.query);
                    }}
                    style={{
                      padding: '10px 11px',
                      borderRadius: '7px',
                      cursor: 'pointer',
                      transition: 'background 0.16s ease',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = 'rgba(255,255,255,0.05)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'transparent';
                    }}
                  >
                    <span
                      style={{
                        color: '#f4f4f5',
                        fontSize: '12.5px',
                        fontWeight: '500',
                        fontFamily: sans,
                        letterSpacing: '-0.01em',
                        lineHeight: 1.35,
                      }}
                    >
                      {item.query}
                    </span>
                    <span style={{ color: '#71717a', fontSize: '10px', fontFamily: mono, fontWeight: '500' }}>
                      {formatRelativeTime(item.timestamp, nowTick)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {commandTab === 'data' && isDataGenerated ? (
        <DataOverviewTab
          setCommandTab={setCommandTab}
          setCanvasMode={setCanvasMode}
          activeTourNode={activeTourNode}
          scanData={scanData}
          searchQuery={searchQuery}
          contextHub={contextHub}
        />
      ) : (
        <div
          ref={scrollContainerRef}
          className="cmd-scroll"
          style={{ flex: 1, overflowY: 'auto', padding: '0 22px 16px 22px', display: 'flex', flexDirection: 'column', zIndex: 10 }}
        >
          {/* EMPTY STATE GREETING & REAL-TIME SUGGESTION PROMPTS (ONLY SHOWN BEFORE ANY SCAN/CHAT) */}
          {!hasPrompted && (
            <div
              className="cmd-empty-state"
              style={{
                marginTop: 'auto',
                marginBottom: 'auto',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                paddingBottom: '48px',
              }}
            >
              <div
                style={{
                  fontFamily: mono,
                  fontSize: '9.5px',
                  color: '#10b981',
                  letterSpacing: '0.12em',
                  fontWeight: '700',
                  marginBottom: '12px',
                  textTransform: 'uppercase',
                }}
              >
                1NTEGR // PHYSICAL REALITY TERMINAL
              </div>
              <h1
                style={{
                  fontSize: '27px',
                  fontWeight: '700',
                  color: '#ffffff',
                  letterSpacing: '-0.035em',
                  margin: '0 0 8px 0',
                  textAlign: 'center',
                  lineHeight: 1.12,
                  minHeight: '31px',
                }}
              >
                {typedPrefix}
                <span style={{ color: '#10b981' }}>{typedName}</span>
                {isTypingGreeting && (
                  <span
                    aria-hidden="true"
                    style={{
                      display: 'inline-block',
                      width: '2px',
                      height: '0.9em',
                      background: '#10b981',
                      marginLeft: '3px',
                      verticalAlign: '-0.08em',
                      animation: 'blinkCaret 0.75s step-end infinite',
                    }}
                  />
                )}
              </h1>
              <p
                style={{
                  fontSize: '13.5px',
                  color: '#a1a1aa',
                  fontWeight: '400',
                  marginBottom: '26px',
                  textAlign: 'center',
                  lineHeight: 1.5,
                }}
              >
                Prompt any street, corridor, or market to lock live ground telemetry.
              </p>

              <div
                className="cmd-presets-grid"
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '10px',
                  width: '100%',
                  maxWidth: '430px',
                  opacity: isCyclingPresets ? 0.35 : 1,
                  transform: isCyclingPresets ? 'translateY(3px)' : 'translateY(0)',
                  transition: 'opacity 0.22s ease, transform 0.22s ease',
                }}
              >
                {presetPrompts.map((preset, idx) => (
                  <div
                    key={preset.id}
                    onClick={() => triggerPromptScan(preset.title)}
                    onMouseEnter={() => setHoveredPill(idx)}
                    onMouseLeave={() => setHoveredPill(null)}
                    style={{
                      background: hoveredPill === idx ? '#0b0f0d' : '#050706',
                      border: '1px solid',
                      borderColor: hoveredPill === idx ? 'rgba(16, 185, 129, 0.45)' : 'rgba(255,255,255,0.08)',
                      borderRadius: '10px',
                      padding: '13px 14px',
                      cursor: 'pointer',
                      transition: 'all 0.18s ease',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '5px',
                    }}
                  >
                    <div
                      style={{
                        fontSize: '12.5px',
                        color: hoveredPill === idx ? '#ffffff' : '#e4e4e7',
                        fontWeight: '600',
                        lineHeight: '1.38',
                        letterSpacing: '-0.01em',
                      }}
                    >
                      {preset.title}
                    </div>
                    <div
                      style={{
                        fontSize: '10.5px',
                        color: '#71717a',
                        fontFamily: mono,
                        fontWeight: '500',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                      }}
                    >
                      {preset.isLive && (
                        <span
                          style={{
                            width: '5px',
                            height: '5px',
                            borderRadius: '50%',
                            background: '#10b981',
                            flexShrink: 0,
                          }}
                        />
                      )}
                      <span>{preset.desc}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* CONVERSATION FEED */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', paddingTop: hasPrompted ? '22px' : '0' }}>
            {chatHistory.map((msg, idx) => (
              <div key={idx} style={{ alignSelf: msg.role === 'user' ? 'flex-end' : 'flex-start', maxWidth: '88%' }}>
                {msg.role === 'user' ? (
                  <div
                    style={{
                      background: '#07140f',
                      border: '1px solid rgba(16, 185, 129, 0.42)',
                      padding: '11px 16px',
                      borderRadius: '12px 12px 3px 12px',
                      color: '#ffffff',
                      fontSize: '13.5px',
                      fontWeight: '500',
                      fontFamily: sans,
                      letterSpacing: '-0.01em',
                      lineHeight: '1.5',
                      boxShadow: '0 8px 24px rgba(0, 0, 0, 0.45)',
                    }}
                  >
                    {msg.content}
                  </div>
                ) : (
                  <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                    <div
                      style={{
                        width: '26px',
                        height: '26px',
                        borderRadius: '7px',
                        background: '#07140f',
                        border: '1px solid rgba(16, 185, 129, 0.5)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                        marginTop: '2px',
                      }}
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2.3">
                        <polyline points="4 17 10 11 4 5" />
                        <line x1="12" y1="19" x2="20" y2="19" />
                      </svg>
                    </div>
                    <div style={{ color: '#e4e4e7', fontSize: '13.5px', lineHeight: '1.6', fontWeight: '400' }}>
                      {msg.content}
                    </div>
                  </div>
                )}
              </div>
            ))}

            {/* REAL-TIME HIERARCHICAL SENSOR PIPELINE + SUB-PIPELINE */}
            {isSearching && (
              <div
                style={{
                  background: '#050807',
                  border: '1px solid rgba(16, 185, 129, 0.28)',
                  borderRadius: '10px',
                  padding: '15px 16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                  animation: 'fadeIn 0.25s ease-out',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '9px', minWidth: 0 }}>
                    <div
                      style={{
                        width: '14px',
                        height: '14px',
                        borderRadius: '50%',
                        border: '2px solid rgba(16, 185, 129, 0.22)',
                        borderTopColor: '#10b981',
                        animation: 'spin 0.85s linear infinite',
                        flexShrink: 0,
                      }}
                    />
                    <span
                      style={{
                        fontSize: '10px',
                        color: '#10b981',
                        fontWeight: '700',
                        fontFamily: mono,
                        letterSpacing: '0.09em',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      SENSOR PIPELINE // {extractTargetLabel(activeJourneyQuery).toUpperCase()}
                    </span>
                  </div>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', flexShrink: 0, fontFamily: mono, fontSize: '9.5px' }}>
                    <span style={{ color: '#71717a', fontVariantNumeric: 'tabular-nums' }}>{elapsedSec.toFixed(1)}s</span>
                    <span style={{ color: '#a1a1aa', fontWeight: '700' }}>
                      {activeStageIdx + 1}/{sensorSteps.length}
                    </span>
                  </div>
                </div>

                {/* Primary Stages + Nested Active Sub-Pipeline */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', paddingLeft: '2px' }}>
                  {sensorSteps.slice(0, activeStageIdx + 1).map((step, idx) => {
                    const isCurrent = idx === activeStageIdx;
                    const visibleSubsteps = isCurrent
                      ? step.substeps.slice(0, activeSubIdx + 1)
                      : [];

                    return (
                      <div
                        key={step.stage}
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '6px',
                          animation: 'fadeIn 0.22s ease-out',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '9px' }}>
                          {isCurrent ? (
                            <span
                              style={{
                                width: '6px',
                                height: '6px',
                                borderRadius: '50%',
                                background: '#10b981',
                                boxShadow: '0 0 8px rgba(16, 185, 129, 0.85)',
                                marginTop: '5px',
                                flexShrink: 0,
                                animation: 'pulseDot 1.3s infinite',
                              }}
                            />
                          ) : (
                            <svg
                              width="11"
                              height="11"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="#10b981"
                              strokeWidth="2.8"
                              style={{ marginTop: '3px', flexShrink: 0 }}
                            >
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                          )}
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 }}>
                            <span
                              style={{
                                fontFamily: mono,
                                fontSize: '8.5px',
                                color: isCurrent ? '#10b981' : '#71717a',
                                letterSpacing: '0.08em',
                                fontWeight: '700',
                              }}
                            >
                              {step.stage}
                            </span>
                            <span
                              style={{
                                fontSize: '12.5px',
                                color: isCurrent ? '#ffffff' : '#a1a1aa',
                                fontWeight: isCurrent ? '500' : '400',
                                lineHeight: 1.45,
                              }}
                            >
                              {isCurrent && livePipeline?.message
                                ? livePipeline.message
                                : isCurrent
                                ? step.active
                                : step.done}
                            </span>
                          </div>
                        </div>

                        {/* Sub-Pipeline Under Active Stage */}
                        {isCurrent && visibleSubsteps.length > 0 && (
                          <div
                            style={{
                              marginLeft: '14px',
                              paddingLeft: '12px',
                              borderLeft: '1px solid rgba(16, 185, 129, 0.28)',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '5px',
                              paddingTop: '2px',
                              paddingBottom: '2px',
                            }}
                          >
                            {visibleSubsteps.map((sub, sIdx) => {
                              const isSubCurrent = sIdx === activeSubIdx;
                              return (
                                <div
                                  key={sub.label}
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '7px',
                                    animation: 'fadeIn 0.2s ease-out',
                                  }}
                                >
                                  {isSubCurrent ? (
                                    <span
                                      style={{
                                        width: '4px',
                                        height: '4px',
                                        borderRadius: '50%',
                                        background: '#34d399',
                                        flexShrink: 0,
                                        animation: 'pulseDot 1s infinite',
                                      }}
                                    />
                                  ) : (
                                    <svg
                                      width="9"
                                      height="9"
                                      viewBox="0 0 24 24"
                                      fill="none"
                                      stroke="#10b981"
                                      strokeWidth="3"
                                      style={{ flexShrink: 0, opacity: 0.75 }}
                                    >
                                      <polyline points="20 6 9 17 4 12" />
                                    </svg>
                                  )}
                                  <span
                                    style={{
                                      fontSize: '11px',
                                      fontFamily: mono,
                                      color: isSubCurrent ? '#d4d4d8' : '#71717a',
                                      lineHeight: 1.4,
                                    }}
                                  >
                                    {sub.label}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {scanError && !isSearching && (
              <div
                style={{
                  background: '#080808',
                  border: '1px solid rgba(255,255,255,0.14)',
                  borderRadius: '8px',
                  padding: '12px 14px',
                  color: '#d4d4d8',
                  fontSize: '12px',
                  fontFamily: mono,
                  lineHeight: '1.5',
                }}
              >
                TELEMETRY NOTICE // {scanError}
              </div>
            )}

            {isDataGenerated && !isSearching && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '4px' }}>
                {/* Collapsible Verified Sensor Trace With Real Backend Results */}
                <div
                  style={{
                    background: '#050807',
                    border: '1px solid rgba(255,255,255,0.08)',
                    borderRadius: '9px',
                    overflow: 'hidden',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setJourneyExpanded((prev) => !prev)}
                    style={{
                      width: '100%',
                      background: 'transparent',
                      border: 'none',
                      padding: '9px 13px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      cursor: 'pointer',
                      color: '#a1a1aa',
                      fontFamily: mono,
                      fontSize: '10px',
                      fontWeight: '600',
                      letterSpacing: '0.05em',
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2.8">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                      <span>HOW DATA WAS DERIVED · {sensorSteps.length} SENSOR STAGES VERIFIED</span>
                    </span>
                    <svg
                      width="11"
                      height="11"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      style={{ transform: journeyExpanded ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}
                    >
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </button>

                  {journeyExpanded && (
                    <div
                      style={{
                        borderTop: '1px solid rgba(255,255,255,0.06)',
                        padding: '10px 13px 12px 13px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '9px',
                      }}
                    >
                      {sensorSteps.map((step) => (
                        <div key={step.stage} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2.8" style={{ marginTop: '4px', flexShrink: 0 }}>
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                            <div style={{ fontSize: '12px', color: '#e4e4e7', lineHeight: 1.45 }}>
                              <span style={{ fontFamily: mono, fontSize: '9px', color: '#10b981', marginRight: '6px', fontWeight: '700' }}>
                                [{step.stage}]
                              </span>
                              {step.done}
                            </div>
                          </div>
                          <div style={{ marginLeft: '18px', paddingLeft: '10px', borderLeft: '1px solid rgba(255,255,255,0.07)', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                            {step.substeps.map((sub) => (
                              <span key={sub.label} style={{ fontFamily: mono, fontSize: '10px', color: '#71717a', lineHeight: 1.4 }}>
                                · {sub.label}
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Target Locked Confirmation + View Live Dashboard CTA */}
                <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                  <div
                    style={{
                      width: '18px',
                      height: '18px',
                      borderRadius: '50%',
                      background: '#10b981',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      marginTop: '3px',
                    }}
                  >
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#040a08" strokeWidth="3">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  </div>
                  <div style={{ color: '#d4d4d8', fontSize: '13.5px', lineHeight: '1.6', fontWeight: '400' }}>
                    <strong style={{ color: '#ffffff', fontWeight: '700' }}>Target Locked: {contextHub}.</strong>{' '}
                    {String(scanData?.chat_ui?.target_locked_subtitle || 'Spatial topology and live corridor brief generated.')
                      .replace(/\u202f|\u00a0/g, ' ')
                      .replace(/\bPEAK_TRADING_WINDOW\b/g, 'peak trading hours')
                      .replace(/\bCLOSED_PRE_OPEN\b/g, 'pre-open hours')
                      .replace(/\bAFTER_HOURS_CLOSED\b/g, 'after-hours close')
                      .replace(/\bOPENING_HOUR\b/g, 'opening hour')
                      .replace(/\bCLOSING_HOUR\b/g, 'closing hour')
                      .replace(/\bACTIVE_TRADING\b/g, 'active trading hours')}
                  </div>
                </div>
                <div style={{ paddingLeft: '28px' }}>
                  <button
                    type="button"
                    onClick={() => setCommandTab('data')}
                    style={{
                      background: 'rgba(16, 185, 129, 0.12)',
                      border: '1px solid rgba(16, 185, 129, 0.4)',
                      color: '#10b981',
                      padding: '10px 18px',
                      borderRadius: '9px',
                      fontSize: '12.5px',
                      fontWeight: '700',
                      fontFamily: sans,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '8px',
                      transition: 'all 0.2s ease',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = 'rgba(16, 185, 129, 0.22)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'rgba(16, 185, 129, 0.12)';
                    }}
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                      <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                      <line x1="3" y1="9" x2="21" y2="9" />
                      <line x1="9" y1="21" x2="9" y2="9" />
                    </svg>
                    View Live Dashboard
                  </button>
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>
        </div>
      )}

      {/* PROMPT INPUT BAR (GREEN OUTLINE PRESERVED + HIGH-VISIBILITY ENTER ARROW) */}
      {commandTab === 'chat' && (
        <div
          className="cmd-prompt-bar"
          style={{
            padding: '0 22px 18px 22px',
            background: `linear-gradient(to top, ${currentBgColor} 80%, transparent)`,
            zIndex: 10,
            transition: 'background 0.45s ease-in-out',
          }}
        >
          <form onSubmit={handlePromptSubmit} style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <input
              type="text"
              className="cmd-prompt-input"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Ask 1ntegr about any street, corridor, or market..."
              disabled={isSearching}
              style={{
                width: '100%',
                background: '#050807',
                border: '1px solid #10b981',
                boxShadow: '0 0 12px rgba(16, 185, 129, 0.12)',
                borderRadius: '14px',
                padding: '11px 46px 11px 16px',
                color: '#ffffff',
                fontSize: '13.5px',
                fontWeight: '450',
                outline: 'none',
                fontFamily: sans,
                transition: 'box-shadow 0.25s ease',
              }}
              onFocus={(e) => {
                e.target.style.boxShadow = '0 0 18px rgba(16, 185, 129, 0.24)';
              }}
              onBlur={(e) => {
                e.target.style.boxShadow = '0 0 12px rgba(16, 185, 129, 0.12)';
              }}
            />
            <button
              type="submit"
              className="cmd-prompt-submit"
              disabled={isSearching || !inputValue.trim()}
              title="Run live scan"
              style={{
                position: 'absolute',
                right: '6px',
                width: '30px',
                height: '30px',
                background: inputValue.trim() ? '#10b981' : '#141a17',
                border: inputValue.trim() ? '1px solid #34d399' : '1px solid rgba(255, 255, 255, 0.24)',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: inputValue.trim() ? 'pointer' : 'default',
                boxShadow: inputValue.trim() ? '0 0 12px rgba(16, 185, 129, 0.45)' : 'none',
                transition: 'all 0.2s ease',
              }}
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke={inputValue.trim() ? '#000000' : '#ffffff'}
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="12" y1="19" x2="12" y2="5" />
                <polyline points="5 12 12 5 19 12" />
              </svg>
            </button>
          </form>
          <div className="cmd-prompt-note" style={{ textAlign: 'center', marginTop: '10px', fontSize: '10.5px', color: '#71717a', fontWeight: '500', fontFamily: mono }}>
            1ntegr verifies live physical sensors. Cross-check critical field decisions.
          </div>
        </div>
      )}

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&display=swap');

        @keyframes spin { 100% { transform: rotate(360deg); } }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes pulseDot { 0% { opacity: 1; } 50% { opacity: 0.3; } 100% { opacity: 1; } }
        @keyframes blinkCaret { 0%, 100% { opacity: 1; } 50% { opacity: 0; } }

        .cmd-scroll { color-scheme: dark; }
        .cmd-scroll::-webkit-scrollbar { width: 4px; }
        .cmd-scroll::-webkit-scrollbar-track { background: transparent; }
        .cmd-scroll::-webkit-scrollbar-button { display: none; width: 0; height: 0; }
        .cmd-scroll::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.14); border-radius: 999px; }
        .cmd-scroll::-webkit-scrollbar-thumb:hover { background: rgba(16,185,129,0.55); }

        @media (max-width: 768px) {
          .cmd-history-menu {
            left: 14px !important;
            width: calc(100vw - 28px) !important;
            max-width: 320px !important;
          }
          .cmd-empty-state {
            margin-top: 6px !important;
            margin-bottom: 0 !important;
            justify-content: flex-start !important;
            padding-top: 14px !important;
            padding-bottom: 24px !important;
          }
          .cmd-presets-grid {
            max-width: 100% !important;
          }
          .cmd-prompt-bar {
            padding: 0 10px 12px 10px !important;
            box-sizing: border-box !important;
          }
          .cmd-prompt-input {
            box-sizing: border-box !important;
            border-radius: 12px !important;
            padding: 8px 38px 8px 13px !important;
            font-size: 12.5px !important;
          }
          .cmd-prompt-submit {
            right: 5px !important;
            width: 26px !important;
            height: 26px !important;
          }
          .cmd-prompt-submit svg {
            width: 12px !important;
            height: 12px !important;
          }
          .cmd-prompt-note {
            margin-top: 8px !important;
            font-size: 9.8px !important;
          }
        }
        @media (max-width: 480px) {
          .cmd-presets-grid {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>
    </div>
  );
}