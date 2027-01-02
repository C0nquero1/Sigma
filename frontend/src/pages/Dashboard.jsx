import React, { useState, useEffect } from 'react';
import Navigation from '../components/Navigation';
import CommandPanel from '../components/CommandPanel';
import TelemetryPanel from '../components/TelemetryPanel';
import MapCanvas from '../components/MapCanvas';
import DeepAnalysisTab from '../components/DeepAnalysisTab';
import BusinessDashboard from '../components/BusinessDashboard';
import API from '../components/API';
import ExportData from '../components/ExportData';
import BillingPage, { PlanPaywallModal, hasRemainingScans, recordScanUsage, syncBillingFromBackend } from '../components/BillingPage';
import Website from './Website';
import SettingsPage from '../components/SettingsPage';
import BrandMark from '../components/BrandMark';
import { getAccessToken, supabase } from '../lib/supabaseClient';

const API_BASE = (import.meta?.env?.VITE_API_BASE_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');
const sans = "'Inter', 'SF Pro Display', -apple-system, BlinkMacSystemFont, sans-serif";
const mono = "'JetBrains Mono', 'Geist Mono', ui-monospace, SFMono-Regular, monospace";

export default function Dashboard({ onNavigate, isAuthenticated = true }) {
  const [navExpanded, setNavExpanded] = useState(false);
  const [deckExpanded, setDeckExpanded] = useState(true);
  const [activePage, setActivePage] = useState('Command');
  const [canvasMode, setCanvasMode] = useState('map');
  const [commandTab, setCommandTab] = useState('chat');

  // Mobile-only viewport state (desktop layout stays 100% untouched above 768px)
  const [isMobile, setIsMobile] = useState(() => (typeof window !== 'undefined' ? window.innerWidth <= 768 : false));
  const [mobilePane, setMobilePane] = useState('deck'); // 'deck' | 'map'

  const [chatHistory, setChatHistory] = useState([]);
  const [scanData, setScanData] = useState(null);
  const [scanError, setScanError] = useState(null);
  const [isSearching, setIsSearching] = useState(false);
  const [isDataGenerated, setIsDataGenerated] = useState(false);
  const [resolvedLocation, setResolvedLocation] = useState(null);
  const [contextHub, setContextHub] = useState('System Initialized');

  const [searchQuery, setSearchQuery] = useState('');
  const [activeTourNode, setActiveTourNode] = useState(null);
  const [paywallReason, setPaywallReason] = useState(null); // null | 'onboarding' | 'exhausted'
  const [billingLoaded, setBillingLoaded] = useState(false);

  const resetChatSession = () => {
    setChatHistory([]);
    setScanData(null);
    setScanError(null);
    setIsDataGenerated(false);
    setResolvedLocation(null);
    setSearchQuery('');
    setContextHub('System Initialized');
    setCommandTab('chat');
  };

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Recalculate MapLibre canvas dimensions when switching to Map pane on mobile
  useEffect(() => {
    if (isMobile && mobilePane === 'map') {
      const t = setTimeout(() => window.dispatchEvent(new Event('resize')), 60);
      return () => clearTimeout(t);
    }
  }, [isMobile, mobilePane]);

  // Hydrate real billing state after auth; auto-show paywall ONLY when quota is exhausted
  useEffect(() => {
    let active = true;
    if (!isAuthenticated) {
      setPaywallReason(null);
      setBillingLoaded(false);
      setChatHistory([]);
      setScanData(null);
      setScanError(null);
      setIsDataGenerated(false);
      setResolvedLocation(null);
      setSearchQuery('');
      setContextHub('System Initialized');
      return undefined;
    }
    setBillingLoaded(false);
    syncBillingFromBackend()
      .then(async (synced) => {
        if (!active) return;
        const exhausted =
          synced.plan !== 'premium' &&
          Number(synced.scansUsed || 0) >= Number(synced.scanLimit || 0);
        if (exhausted) {
          setBillingLoaded(true);
          setPaywallReason('exhausted');
          return;
        }

        const qs = typeof window !== 'undefined' ? window.location.search : '';
        const isCheckoutReturn = qs.includes('paystack_callback=') || qs.includes('tx_ref=') || qs.includes('transaction_id=');
        let shouldShowOnboarding = false;

        if (!isCheckoutReturn && supabase?.auth?.getUser) {
          try {
            const { data } = await supabase.auth.getUser();
            const activeUser = data?.user || null;
            if (!active) return;

            if (activeUser?.id) {
              const pendingKey = `1ntegr_pending_signup_billing_${activeUser.id}`;
              const seenKey = `1ntegr_signup_billing_seen_${activeUser.id}`;
              let hasPendingFlag = false;
              let seenLocal = false;
              try {
                hasPendingFlag = localStorage.getItem(pendingKey) === '1';
                seenLocal = localStorage.getItem(seenKey) === '1';
              } catch {
                // ignore storage restrictions
              }

              const seenServer = Boolean(activeUser.user_metadata?.signup_billing_seen);
              const createdMs = activeUser.created_at ? Date.parse(activeUser.created_at) : NaN;
              const lastSignInMs = activeUser.last_sign_in_at ? Date.parse(activeUser.last_sign_in_at) : NaN;
              const confirmedMs = activeUser.email_confirmed_at ? Date.parse(activeUser.email_confirmed_at) : NaN;
              const nowMs = Date.now();
              const TEN_MIN = 10 * 60 * 1000;
              const THREE_DAYS = 72 * 60 * 60 * 1000;

              const freshFromCreate =
                Number.isFinite(createdMs) &&
                Number.isFinite(lastSignInMs) &&
                Math.abs(lastSignInMs - createdMs) <= TEN_MIN &&
                nowMs - createdMs <= THREE_DAYS;

              const freshFromConfirm =
                Number.isFinite(createdMs) &&
                Number.isFinite(confirmedMs) &&
                Number.isFinite(lastSignInMs) &&
                Math.abs(lastSignInMs - confirmedMs) <= TEN_MIN &&
                nowMs - createdMs <= THREE_DAYS;

              if (hasPendingFlag && !seenServer) {
                shouldShowOnboarding = true;
              } else if (
                !seenServer &&
                !seenLocal &&
                synced.plan === 'free' &&
                Number(synced.scansUsed || 0) === 0 &&
                (freshFromCreate || freshFromConfirm)
              ) {
                shouldShowOnboarding = true;
              }

              if (shouldShowOnboarding) {
                try {
                  localStorage.removeItem(pendingKey);
                  localStorage.setItem(seenKey, '1');
                } catch {
                  // ignore storage restrictions
                }
                if (supabase?.auth?.updateUser) {
                  supabase.auth.updateUser({ data: { signup_billing_seen: true } }).catch(() => {});
                }
              } else if (hasPendingFlag) {
                try {
                  localStorage.removeItem(pendingKey);
                } catch {
                  // ignore storage restrictions
                }
              }
            }
          } catch {
            // fail open if user lookup fails
          }
        }

        if (!active) return;
        setBillingLoaded(true);
        setPaywallReason(shouldShowOnboarding ? 'onboarding' : null);
      })
      .catch(() => {
        if (active) setBillingLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  // CRITICAL FIX: Automatically close Deep Analysis when navigating away
  useEffect(() => {
    if (activePage !== 'Command') {
      setCanvasMode('map');
    }
  }, [activePage]);

  const executeIntelligenceScan = async (promptText, candidateToForce = null) => {
    // Enforce monthly scan quota using hydrated billing state before calling backend
    if (!billingLoaded) {
      const synced = await syncBillingFromBackend();
      setBillingLoaded(true);
      const hasQuota =
        synced.plan === 'premium' ||
        Number(synced.scansUsed || 0) < Number(synced.scanLimit || 0);
      if (!hasQuota) {
        setPaywallReason('exhausted');
        return;
      }
    } else if (!hasRemainingScans()) {
      setPaywallReason('exhausted');
      return;
    }

    setIsSearching(true);
    setIsDataGenerated(false);
    setScanError(null);
    setContextHub(promptText);
    setSearchQuery(promptText);

    try {
      const payload = { prompt: promptText };
      if (candidateToForce && candidateToForce.latitude != null && candidateToForce.longitude != null) {
        payload.explicit_lat = Number(candidateToForce.latitude);
        payload.explicit_lon = Number(candidateToForce.longitude);
      }

      const token = await getAccessToken();
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch(`${API_BASE}/api/v1/intelligence/scan`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.detail || `Backend returned HTTP ${res.status}`);
      }
      if (data?.status === 'AMBIGUOUS_TARGET') {
        throw new Error(data?.message || 'Specify a more precise street, corridor, or city.');
      }

      setScanData(data);
      const ov = data?.city_overview || {};
      const resolvedName = ov.city_name || data?.temporal_context?.mobile_device_telemetry?.venue_anchor || promptText;
      if (ov.lat != null && ov.lon != null) {
        setResolvedLocation({ lat: Number(ov.lat), lng: Number(ov.lon), name: resolvedName });
      }
      setContextHub(resolvedName);
      setIsDataGenerated(true);
      recordScanUsage();
    } catch (err) {
      setScanError(err?.message || 'Unable to reach 1ntegr backend at http://127.0.0.1:8000.');
      setIsDataGenerated(false);
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: isMobile ? 'column' : 'row',
        height: isMobile ? '100dvh' : '100vh',
        width: '100vw',
        background: '#000000',
        color: '#ededef',
        overflow: 'hidden',
        position: 'relative',
        paddingBottom: isMobile ? 'calc(58px + env(safe-area-inset-bottom))' : 0,
        boxSizing: 'border-box',
      }}
    >
      {/* Plan Paywall Modal (Post-Auth Onboarding + Monthly Scan Limit Exhausted) */}
      <PlanPaywallModal
        isOpen={isAuthenticated && billingLoaded && Boolean(paywallReason)}
        reason={paywallReason || 'onboarding'}
        onClose={() => setPaywallReason(null)}
      />

      {/* Renders the Website over the dashboard if these tabs are clicked */}
      {['About', 'Documentation', 'Support'].includes(activePage) && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: '#000' }}>
          <Website onNavigate={() => setActivePage('Command')} initialSection={activePage === 'Documentation' ? 'docs' : activePage === 'Support' ? 'support' : 'top'} />
        </div>
      )}

      {/* PERFECTED OVERLAY: Anchored to left 0 to prevent background bleeding */}
      <div
        style={{
          position: 'fixed',
          top: 0,
          right: 0,
          bottom: isMobile ? 'calc(58px + env(safe-area-inset-bottom))' : 0,
          left: 0,
          paddingLeft: isMobile ? 0 : navExpanded ? '240px' : '64px',
          opacity: activePage === 'Command' && canvasMode === 'analysis' ? 1 : 0,
          pointerEvents: activePage === 'Command' && canvasMode === 'analysis' ? 'auto' : 'none',
          transition: 'opacity 0.4s cubic-bezier(0.16, 1, 0.3, 1), padding-left 0.4s ease-in-out',
          zIndex: 40,
          background: '#000000',
        }}
      >
        <div style={{ position: 'relative', width: '100%', height: '100%' }}>
          <DeepAnalysisTab canvasMode={canvasMode} scanData={scanData} contextHub={contextHub} setCanvasMode={setCanvasMode} />
        </div>
      </div>

      <Navigation navExpanded={navExpanded} setNavExpanded={setNavExpanded} activePage={activePage} setActivePage={setActivePage} setCanvasMode={setCanvasMode} />

      {activePage === 'Business' ? (
        <BusinessDashboard />
      ) : ['API', 'Export', 'Billing', 'Settings'].includes(activePage) ? (
        <div className="sigma-mono-scroll" style={{ flex: 1, height: '100%', minHeight: 0, background: '#000000', color: '#fff', overflowY: 'auto' }}>
          {activePage === 'API' && <API />}
          {activePage === 'Export' && <ExportData scanData={scanData} contextHub={contextHub} />}
          {activePage === 'Billing' && <BillingPage onNavigateToApi={() => setActivePage('API')} />}
          {activePage === 'Settings' && (
            <SettingsPage
              onNavigate={onNavigate}
              onReturn={() => setActivePage('Command')}
              onNavigateToApi={() => setActivePage('API')}
            />
          )}
        </div>
      ) : isMobile ? (
        /* ====================================================================
           MOBILE FULL-SCREEN DECK / MAP SWITCHER (<= 768px ONLY)
           ==================================================================== */
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0, position: 'relative', background: '#000000' }}>
          {/* Compact Top Switcher Bar */}
          <div
            style={{
              height: '48px',
              padding: '0 14px',
              borderBottom: '1px solid rgba(255,255,255,0.08)',
              background: '#020403',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
              flexShrink: 0,
              zIndex: 35,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
              <span style={{ display: 'flex', flexShrink: 0 }}>
                <BrandMark size={15} />
              </span>
              <span
                style={{
                  fontSize: '12.5px',
                  fontWeight: '650',
                  color: '#ffffff',
                  fontFamily: sans,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                1ntegr
              </span>
            </div>

            <div
              style={{
                display: 'inline-flex',
                background: '#0a0c0b',
                border: '1px solid rgba(255,255,255,0.12)',
                borderRadius: '100px',
                padding: '2px',
                gap: '2px',
                flexShrink: 0,
              }}
            >
              <button
                type="button"
                onClick={() => setMobilePane('deck')}
                style={{
                  border: 'none',
                  borderRadius: '100px',
                  padding: '5px 12px',
                  fontSize: '11px',
                  fontWeight: '650',
                  fontFamily: mono,
                  cursor: 'pointer',
                  background: mobilePane === 'deck' ? '#10b981' : 'transparent',
                  color: mobilePane === 'deck' ? '#000000' : '#a1a1aa',
                }}
              >
                Deck
              </button>
              <button
                type="button"
                onClick={() => setMobilePane('map')}
                style={{
                  border: 'none',
                  borderRadius: '100px',
                  padding: '5px 12px',
                  fontSize: '11px',
                  fontWeight: '650',
                  fontFamily: mono,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  background: mobilePane === 'map' ? '#10b981' : 'transparent',
                  color: mobilePane === 'map' ? '#000000' : '#a1a1aa',
                }}
              >
                {isDataGenerated && mobilePane !== 'map' && (
                  <span style={{ width: '5px', height: '5px', borderRadius: '50%', background: '#10b981' }} />
                )}
                Map
              </button>
            </div>
          </div>

          {/* Mounted Dual Stage (Zero State Loss When Switching Deck <-> Map) */}
          <div style={{ flex: 1, position: 'relative', minHeight: 0, overflow: 'hidden' }}>
            <div
              style={{
                position: 'absolute',
                inset: 0,
                zIndex: mobilePane === 'deck' ? 15 : 5,
                opacity: mobilePane === 'deck' ? 1 : 0,
                pointerEvents: mobilePane === 'deck' ? 'auto' : 'none',
                background: '#000000',
              }}
            >
              <CommandPanel
                executeIntelligenceScan={executeIntelligenceScan}
                isSearching={isSearching}
                isDataGenerated={isDataGenerated}
                scanData={scanData}
                scanError={scanError}
                searchQuery={searchQuery}
                contextHub={contextHub}
                setCanvasMode={setCanvasMode}
                activeTourNode={activeTourNode}
                commandTab={commandTab}
                setCommandTab={setCommandTab}
                isAuthenticated={isAuthenticated}
                chatHistory={chatHistory}
                setChatHistory={setChatHistory}
                onResetChat={resetChatSession}
              />
            </div>

            <div
              style={{
                position: 'absolute',
                inset: 0,
                zIndex: mobilePane === 'map' ? 15 : 5,
                opacity: mobilePane === 'map' ? 1 : 0,
                pointerEvents: mobilePane === 'map' ? 'auto' : 'none',
              }}
            >
              <MapCanvas
                searchQuery={searchQuery}
                resolvedLocation={resolvedLocation}
                isDataGenerated={isDataGenerated}
                scanData={scanData}
                canvasMode={canvasMode}
                setCanvasMode={setCanvasMode}
                setActiveTourNode={setActiveTourNode}
              />
            </div>
          </div>
        </div>
      ) : (
        /* ====================================================================
           DESKTOP 40/60 SPLIT VIEW (100% UNCHANGED)
           ==================================================================== */
        <div style={{ flex: 1, display: 'flex', minWidth: 0, height: '100%', position: 'relative' }}>
          {/* 40% Command / Data Panel */}
          <div
            style={{
              width: deckExpanded ? '40%' : '0%',
              minWidth: deckExpanded ? '360px' : '0px',
              maxWidth: deckExpanded ? '40%' : '0%',
              flex: deckExpanded ? '0 0 40%' : '0 0 0%',
              display: 'flex',
              flexDirection: 'column',
              background: '#000000',
              borderRight: '1px solid rgba(255,255,255,0.08)',
              position: 'relative',
              zIndex: 20,
              transition: 'all 0.3s ease-in-out',
            }}
          >
            <div
              onClick={() => setDeckExpanded(!deckExpanded)}
              style={{
                position: 'absolute',
                top: '50%',
                right: '-14px',
                transform: 'translateY(-50%)',
                width: '28px',
                height: '56px',
                background: '#000000',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '14px',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                cursor: 'pointer',
                zIndex: 50,
                color: '#fff',
              }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polyline points={deckExpanded ? '15 18 9 12 15 6' : '9 18 15 12 9 6'} />
              </svg>
            </div>

            <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column', opacity: deckExpanded ? 1 : 0, transition: 'opacity 0.2s' }}>
              {activePage !== 'Command' ? (
                <TelemetryPanel
                  activePage={activePage}
                  setActivePage={setActivePage}
                  scanData={scanData}
                  contextHub={contextHub}
                  executeIntelligenceScan={executeIntelligenceScan}
                />
              ) : (
                <CommandPanel
                  executeIntelligenceScan={executeIntelligenceScan}
                  isSearching={isSearching}
                  isDataGenerated={isDataGenerated}
                  scanData={scanData}
                  scanError={scanError}
                  searchQuery={searchQuery}
                  contextHub={contextHub}
                  setCanvasMode={setCanvasMode}
                  activeTourNode={activeTourNode}
                  commandTab={commandTab}
                  setCommandTab={setCommandTab}
                  isAuthenticated={isAuthenticated}
                  chatHistory={chatHistory}
                  setChatHistory={setChatHistory}
                  onResetChat={resetChatSession}
                />
              )}
            </div>
          </div>

          {/* 60% Map Canvas */}
          <div style={{ flex: deckExpanded ? '1 1 60%' : '1 1 100%', minWidth: 0, position: 'relative' }}>
            <MapCanvas searchQuery={searchQuery} resolvedLocation={resolvedLocation} isDataGenerated={isDataGenerated} scanData={scanData} canvasMode={canvasMode} setCanvasMode={setCanvasMode} setActiveTourNode={setActiveTourNode} />
          </div>
        </div>
      )}

      <style>{`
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