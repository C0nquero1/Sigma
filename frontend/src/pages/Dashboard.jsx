import React, { useState, useEffect } from 'react';
import Navigation from '../components/Navigation';
import CommandPanel from '../components/CommandPanel';
import TelemetryPanel from '../components/TelemetryPanel';
import MapCanvas from '../components/MapCanvas';
import DeepAnalysisTab from '../components/DeepAnalysisTab';
import BusinessDashboard from '../components/BusinessDashboard';
import API from '../components/API';
import ExportData from '../components/ExportData';
import BillingPage, { PlanPaywallModal, hasRemainingScans, recordScanUsage } from '../components/BillingPage';
import Website from './Website';
import SettingsPage from '../components/SettingsPage';

const API_BASE = (import.meta?.env?.VITE_API_BASE_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');

export default function Dashboard({ onNavigate, isAuthenticated = true }) {
  const [navExpanded, setNavExpanded] = useState(false);
  const [deckExpanded, setDeckExpanded] = useState(true);
  const [activePage, setActivePage] = useState('Command');
  const [canvasMode, setCanvasMode] = useState('map');
  const [commandTab, setCommandTab] = useState('chat');

  const [scanData, setScanData] = useState(null);
  const [scanError, setScanError] = useState(null);
  const [isSearching, setIsSearching] = useState(false);
  const [isDataGenerated, setIsDataGenerated] = useState(false);
  const [resolvedLocation, setResolvedLocation] = useState(null);
  const [contextHub, setContextHub] = useState('System Initialized');

  const [searchQuery, setSearchQuery] = useState('');
  const [activeTourNode, setActiveTourNode] = useState(null);
  const [paywallReason, setPaywallReason] = useState(null); // null | 'onboarding' | 'exhausted'

  // Trigger plan paywall ONLY AFTER authentication completes (so AuthPage runs first and clicks are unlocked)
  useEffect(() => {
    if (!isAuthenticated) {
      setPaywallReason(null);
      return;
    }
    try {
      const seen = sessionStorage.getItem('sigma_paywall_seen');
      if (!seen) {
        sessionStorage.setItem('sigma_paywall_seen', '1');
        setPaywallReason('onboarding');
      }
    } catch {
      // ignore storage restrictions
    }
  }, [isAuthenticated]);

  // CRITICAL FIX: Automatically close Deep Analysis when navigating away
  useEffect(() => {
    if (activePage !== 'Command') {
      setCanvasMode('map');
    }
  }, [activePage]);

  const executeIntelligenceScan = async (promptText, candidateToForce = null) => {
    // Enforce monthly scan quota before calling backend
    if (!hasRemainingScans()) {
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

      const res = await fetch(`${API_BASE}/api/v1/intelligence/scan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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
      setScanError(err?.message || 'Unable to reach Sigma backend at http://127.0.0.1:8000.');
      setIsDataGenerated(false);
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <div style={{ display: 'flex', height: '100vh', width: '100vw', background: '#000000', color: '#ededef', overflow: 'hidden', position: 'relative' }}>

      {/* Plan Paywall Modal (Post-Auth Onboarding + Monthly Scan Limit Exhausted) */}
      <PlanPaywallModal
        isOpen={isAuthenticated && Boolean(paywallReason)}
        reason={paywallReason || 'onboarding'}
        onClose={() => setPaywallReason(null)}
      />

      {/* Renders the Website over the dashboard if these tabs are clicked */}
      {['About', 'Documentation', 'Support'].includes(activePage) && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: '#000' }}>
          <Website onNavigate={() => setActivePage('Command')} />
        </div>
      )}

      {/* PERFECTED OVERLAY: Anchored to left 0 to prevent background bleeding */}
      <div style={{
        position: 'fixed',
        top: 0, right: 0, bottom: 0, left: 0,
        paddingLeft: navExpanded ? '240px' : '64px',
        opacity: (activePage === 'Command' && canvasMode === 'analysis') ? 1 : 0,
        pointerEvents: (activePage === 'Command' && canvasMode === 'analysis') ? 'auto' : 'none',
        transition: 'opacity 0.4s cubic-bezier(0.16, 1, 0.3, 1), padding-left 0.4s ease-in-out',
        zIndex: 40,
        background: '#000000'
      }}>
        <div style={{ position: 'relative', width: '100%', height: '100%' }}>
          <DeepAnalysisTab canvasMode={canvasMode} scanData={scanData} contextHub={contextHub} setCanvasMode={setCanvasMode} />
        </div>
      </div>

      <Navigation navExpanded={navExpanded} setNavExpanded={setNavExpanded} activePage={activePage} setActivePage={setActivePage} setCanvasMode={setCanvasMode} />

      {activePage === 'Business' ? (
        <BusinessDashboard />
        ) : ['API', 'Export', 'Billing', 'Settings'].includes(activePage) ? (
          <div style={{ flex: 1, background: '#000000', color: '#fff', overflowY: 'auto' }}>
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
        ) : (
        <div style={{ flex: 1, display: 'flex', minWidth: 0, height: '100%', position: 'relative' }}>
          {/* 40% Command / Data Panel */}
          <div style={{ 
            width: deckExpanded ? '40%' : '0%', 
            minWidth: deckExpanded ? '360px' : '0px', 
            maxWidth: deckExpanded ? '40%' : '0%', 
            flex: deckExpanded ? '0 0 40%' : '0 0 0%', 
            display: 'flex', flexDirection: 'column', 
            background: '#000000', 
            borderRight: '1px solid rgba(255,255,255,0.08)',
            position: 'relative', 
            zIndex: 20, 
            transition: 'all 0.3s ease-in-out' 
          }}>

            <div onClick={() => setDeckExpanded(!deckExpanded)} style={{ position: 'absolute', top: '50%', right: '-14px', transform: 'translateY(-50%)', width: '28px', height: '56px', background: '#000000', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '14px', display: 'flex', justifyContent: 'center', alignItems: 'center', cursor: 'pointer', zIndex: 50, color: '#fff' }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points={deckExpanded ? "15 18 9 12 15 6" : "9 18 15 12 9 6"} /></svg>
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
    </div>
  );
}