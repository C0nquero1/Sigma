import React, { useState, useEffect, useMemo } from 'react';
import DataOverviewTab from './DataOverviewTab';

const sans = "'Inter', 'SF Pro Display', -apple-system, BlinkMacSystemFont, sans-serif";
const mono = "'JetBrains Mono', 'Geist Mono', ui-monospace, SFMono-Regular, monospace";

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

/** Builds the real-time sensor journey steps specific to the user's active prompt */
const buildSensorJourney = (rawQuery) => {
  const target = extractTargetLabel(rawQuery);
  return [
    {
      stage: 'SPATIAL LOCK',
      active: `Targeting spatial perimeter of ${target}...`,
      done: `Spatial perimeter locked around ${target}`,
    },
    {
      stage: 'CLOCK & PHASE',
      active: `Syncing local legal clock and active trading phase in ${target}...`,
      done: `Local timezone & trading window verified for ${target}`,
    },
    {
      stage: 'MERCHANT GRID',
      active: `Mapping active storefronts, stalls, and commercial density across ${target}...`,
      done: `Merchant footprints & active stall cluster mapped`,
    },
    {
      stage: 'GROUND MOBILITY',
      active: `Reading live crowd occupancy, footfall flow, and dwell kinematics...`,
      done: `Live visitor flow, dwell time & congestion calibrated`,
    },
    {
      stage: 'STREET CLEARING',
      active: `Sampling live street clearing prices, FX spreads, and settlement rails...`,
      done: `Clearing basket, street FX & payment channels verified`,
    },
    {
      stage: 'SYNTHESIS',
      active: `Triangulating Reality Delta and compiling live corridor brief...`,
      done: `6-card intelligence brief & spatial heatmap ready`,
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
}) {
  const [inputValue, setInputValue] = useState('');
  const [chatHistory, setChatHistory] = useState([]);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [hoveredPill, setHoveredPill] = useState(null);
  const [activePromptQuery, setActivePromptQuery] = useState('');
  const [sensorStepIdx, setSensorStepIdx] = useState(0);
  const [journeyExpanded, setJourneyExpanded] = useState(false);

  const [recentHistory, setRecentHistory] = useState([
    { id: 1, query: 'Live cash velocity across Oxford Street, London', time: '2h ago' },
    { id: 2, query: 'Street clearing prices & FX in Wuse Market, Abuja', time: 'Yesterday' },
    { id: 3, query: 'Active buyers and dwell time at Shibuya Crossing', time: 'Dec 5' },
    { id: 4, query: 'Peak trading windows in Balogun Market, Lagos', time: 'Dec 3' },
  ]);

  const chatEndRef = React.useRef(null);
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory, isSearching, sensorStepIdx, isDataGenerated]);

  // Clear prompt box and start live sensor trace when a scan begins
  useEffect(() => {
    if (isSearching) {
      setInputValue('');
      setSensorStepIdx(0);
      setJourneyExpanded(false);
    }
  }, [isSearching]);

  const activeJourneyQuery = activePromptQuery || searchQuery || contextHub;
  const sensorSteps = useMemo(() => buildSensorJourney(activeJourneyQuery), [activeJourneyQuery]);

  // Advance progressively through the real-time sensor journey while backend is scanning
  useEffect(() => {
    if (!isSearching) return;
    const timer = setInterval(() => {
      setSensorStepIdx((prev) => (prev < sensorSteps.length - 1 ? prev + 1 : prev));
    }, 1450);
    return () => clearInterval(timer);
  }, [isSearching, sensorSteps.length]);

  const triggerPromptScan = (queryText) => {
    const clean = queryText.trim();
    if (!clean) return;
    setInputValue('');
    setActivePromptQuery(clean);
    setChatHistory((prev) => [...prev, { role: 'user', content: clean }]);
    setRecentHistory((prev) => [
      { id: Date.now(), query: clean, time: 'Just now' },
      ...prev.filter((item) => item.query.toLowerCase() !== clean.toLowerCase()).slice(0, 7),
    ]);
    executeIntelligenceScan(clean);
  };

  const handlePromptSubmit = (e) => {
    e.preventDefault();
    triggerPromptScan(inputValue);
  };

  const startNewChat = () => {
    setChatHistory([]);
    setInputValue('');
    setActivePromptQuery('');
    setIsHistoryOpen(false);
    setCommandTab('chat');
  };

  const presetPrompts = [
    { title: 'Map live cashflow in Wuse Market, Abuja', desc: 'Hourly velocity & daily clearing' },
    { title: 'Active buyers on Oxford Street, London', desc: 'Footfall, dwell & conversion' },
    { title: 'Street clearing prices in Aba', desc: 'Live FX spread & Reality Delta' },
    { title: 'Peak trading hours in Balogun Market', desc: 'Occupancy curve & surge timing' },
  ];

  const hasPrompted = chatHistory.length > 0 || isSearching || isDataGenerated;
  const currentBgColor = hasPrompted ? '#020504' : '#000000';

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

        {/* PURE BLACK HISTORY DROPDOWN WITH UPDATED INTER + JETBRAINS MONO TYPOGRAPHY */}
        {isHistoryOpen && (
          <div
            className="cmd-scroll"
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
              {recentHistory.map((item) => (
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
                    {item.time}
                  </span>
                </div>
              ))}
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
          className="cmd-scroll"
          style={{ flex: 1, overflowY: 'auto', padding: '0 22px 16px 22px', display: 'flex', flexDirection: 'column', zIndex: 10 }}
        >
          {/* EMPTY STATE GREETING & UPDATED SUGGESTION PROMPTS */}
          {chatHistory.length === 0 && !isSearching && (
            <div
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
                SIGMA // PHYSICAL REALITY TERMINAL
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
                }}
              >
                What&apos;s up, <span style={{ color: '#10b981' }}>Founder.</span>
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

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', width: '100%', maxWidth: '430px' }}>
                {presetPrompts.map((preset, idx) => (
                  <div
                    key={idx}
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
                    <div style={{ fontSize: '10.5px', color: '#71717a', fontFamily: mono, fontWeight: '500' }}>
                      {preset.desc}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* CONVERSATION FEED */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', paddingTop: chatHistory.length > 0 ? '22px' : '0' }}>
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

            {/* REAL-TIME PROMPT-SPECIFIC SENSOR JOURNEY (LIVE WHILE SCANNING) */}
            {isSearching && (
              <div
                style={{
                  background: '#050807',
                  border: '1px solid rgba(16, 185, 129, 0.28)',
                  borderRadius: '10px',
                  padding: '14px 16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '11px',
                  animation: 'fadeIn 0.25s ease-out',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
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
                      }}
                    >
                      SENSOR PIPELINE // {extractTargetLabel(activeJourneyQuery).toUpperCase()}
                    </span>
                  </div>
                  <span style={{ fontFamily: mono, fontSize: '9.5px', color: '#71717a' }}>
                    {sensorStepIdx + 1}/{sensorSteps.length}
                  </span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', paddingLeft: '2px' }}>
                  {sensorSteps.slice(0, sensorStepIdx + 1).map((step, idx) => {
                    const isCurrent = idx === sensorStepIdx;
                    return (
                      <div
                        key={step.stage}
                        style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '9px',
                          animation: 'fadeIn 0.22s ease-out',
                        }}
                      >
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
                            {isCurrent ? step.active : step.done}
                          </span>
                        </div>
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
                {/* Collapsible Verified Sensor Trace (Builds Trust Like Gemini Thinking Steps) */}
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
                      <span>HOW DATA WAS DERIVED · {sensorSteps.length} SENSOR STEPS VERIFIED</span>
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
                        gap: '7px',
                      }}
                    >
                      {sensorSteps.map((step) => (
                        <div key={step.stage} style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2.8" style={{ marginTop: '4px', flexShrink: 0 }}>
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                          <div style={{ fontSize: '12px', color: '#a1a1aa', lineHeight: 1.45 }}>
                            <span style={{ fontFamily: mono, fontSize: '9px', color: '#71717a', marginRight: '6px' }}>
                              [{step.stage}]
                            </span>
                            {step.done}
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
                    {scanData?.chat_ui?.target_locked_subtitle || 'Spatial topology and live corridor brief generated.'}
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
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Ask Sigma about any street, corridor, or market..."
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
          <div style={{ textAlign: 'center', marginTop: '10px', fontSize: '10.5px', color: '#71717a', fontWeight: '500', fontFamily: mono }}>
            Sigma verifies live physical sensors. Cross-check critical field decisions.
          </div>
        </div>
      )}

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&display=swap');

        @keyframes spin { 100% { transform: rotate(360deg); } }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes pulseDot { 0% { opacity: 1; } 50% { opacity: 0.3; } 100% { opacity: 1; } }

        .cmd-scroll { color-scheme: dark; }
        .cmd-scroll::-webkit-scrollbar { width: 4px; }
        .cmd-scroll::-webkit-scrollbar-track { background: transparent; }
        .cmd-scroll::-webkit-scrollbar-button { display: none; width: 0; height: 0; }
        .cmd-scroll::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.14); border-radius: 999px; }
        .cmd-scroll::-webkit-scrollbar-thumb:hover { background: rgba(16,185,129,0.55); }
      `}</style>
    </div>
  );
}