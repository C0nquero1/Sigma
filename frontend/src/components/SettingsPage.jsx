import React, { useState, useEffect } from 'react';
import BillingPage, { getBillingState, API_ACCESS_STORAGE_KEY } from './BillingPage';

const sans = "'Inter', 'SF Pro Display', -apple-system, BlinkMacSystemFont, sans-serif";
const mono = "'JetBrains Mono', 'Geist Mono', ui-monospace, SFMono-Regular, monospace";

/* --- Sleek Architectural SVG Icons --- */
const IconProfile = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="square" strokeLinejoin="miter">
    <circle cx="12" cy="8.5" r="3.5" />
    <path d="M4.5 20C4.5 16.2 7.8 14 12 14C16.2 14 19.5 16.2 19.5 20" />
  </svg>
);

const IconShield = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="square" strokeLinejoin="miter">
    <path d="M12 3L19.5 6.2V12.2C19.5 16.8 16.3 19.9 12 21.5C7.7 19.9 4.5 16.8 4.5 12.2V6.2L12 3Z" />
    <path d="M9.2 12.2L11.2 14.2L15.2 10.2" />
  </svg>
);

const IconBilling = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="square" strokeLinejoin="miter">
    <rect x="3" y="5" width="18" height="14" rx="1.5" />
    <line x1="3" y1="10" x2="21" y2="10" />
    <line x1="7.5" y1="15" x2="12.5" y2="15" stroke="#10b981" />
  </svg>
);

const IconAnalytics = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="square" strokeLinejoin="miter">
    <rect x="3.5" y="4" width="17" height="16" rx="1.5" />
    <path d="M8 15.5V11.5M12 15.5V8.5M16 15.5V12.5" />
  </svg>
);

const IconReturn = ({ size = 13 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square" strokeLinejoin="miter">
    <rect x="3" y="3" width="18" height="18" rx="2" />
    <path d="M15 9V13H9" />
    <polyline points="11.5 10.5 9 13 11.5 15.5" />
  </svg>
);

const CornerReticles = ({ color = 'rgba(16, 185, 129, 0.42)', size = 8 }) => (
  <>
    <span style={{ position: 'absolute', top: -1, left: -1, width: size, height: size, borderTop: `1.5px solid ${color}`, borderLeft: `1.5px solid ${color}`, pointerEvents: 'none' }} />
    <span style={{ position: 'absolute', top: -1, right: -1, width: size, height: size, borderTop: `1.5px solid ${color}`, borderRight: `1.5px solid ${color}`, pointerEvents: 'none' }} />
    <span style={{ position: 'absolute', bottom: -1, left: -1, width: size, height: size, borderBottom: `1.5px solid ${color}`, borderLeft: `1.5px solid ${color}`, pointerEvents: 'none' }} />
    <span style={{ position: 'absolute', bottom: -1, right: -1, width: size, height: size, borderBottom: `1.5px solid ${color}`, borderRight: `1.5px solid ${color}`, pointerEvents: 'none' }} />
  </>
);

export default function AccountSettings({ onReturn, onBack, onNavigate, onNavigateToApi }) {
  const [activeTab, setActiveTab] = useState('Profile');
  const [savedNotice, setSavedNotice] = useState(false);
  const [twoFAEnabled, setTwoFAEnabled] = useState(false);
  const [billingSnap, setBillingSnap] = useState(() => getBillingState());
  const [apiSnap, setApiSnap] = useState({ status: 'locked' });

  useEffect(() => {
    setBillingSnap(getBillingState());
    try {
      const raw = localStorage.getItem(API_ACCESS_STORAGE_KEY);
      setApiSnap(raw ? JSON.parse(raw) : { status: 'locked' });
    } catch {
      setApiSnap({ status: 'locked' });
    }
  }, [activeTab]);

  const tabs = [
    { id: 'Profile', label: 'Profile', icon: IconProfile },
    { id: 'Billing & Plans', label: 'Billing & Plans', icon: IconBilling },
    { id: 'Account Settings', label: 'Account Settings', icon: IconShield },
    { id: 'Analytics', label: 'Analytics', icon: IconAnalytics },
  ];

  const handleReturn = () => {
    if (onReturn) onReturn();
    else if (onBack) onBack();
    else if (onNavigate) onNavigate('platform');
  };

  const handleSave = () => {
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2200);
  };

  return (
    <div
      className="sigma-mono-scroll"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '32px',
        fontFamily: sans,
        minHeight: '100%',
        background: '#000000',
        color: '#ffffff',
        padding: '44px 4.5vw 72px 4.5vw',
        boxSizing: 'border-box',
        position: 'relative',
      }}
    >
      {/* Subtle Monochrome Dot Grid */}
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

      <div style={{ position: 'relative', zIndex: 1, maxWidth: '1320px', width: '100%', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '32px' }}>
        {/* Top Header with Aligned Return Button */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            gap: '20px',
            flexWrap: 'wrap',
            paddingBottom: '24px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          }}
        >
          <div>
            <div
              style={{
                fontSize: '10.5px',
                color: '#10b981',
                fontFamily: mono,
                textTransform: 'uppercase',
                letterSpacing: '0.12em',
                marginBottom: '10px',
                fontWeight: '700',
              }}
            >
              SYSTEM IDENTITY // SETTINGS &amp; BILLING
            </div>
            <h1
              style={{
                fontSize: 'clamp(26px, 2.8vw, 34px)',
                fontWeight: '700',
                color: '#ffffff',
                letterSpacing: '-0.035em',
                margin: 0,
                lineHeight: 1.08,
              }}
            >
              Account Settings
            </h1>
          </div>

          <button
            type="button"
            onClick={handleReturn}
            className="acc-return-btn"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              background: '#080808',
              border: '1px solid rgba(255, 255, 255, 0.14)',
              borderRadius: '7px',
              padding: '8px 14px',
              color: '#e4e4e7',
              fontSize: '12.5px',
              fontWeight: '600',
              fontFamily: sans,
              cursor: 'pointer',
              transition: 'all 0.18s ease',
            }}
          >
            <IconReturn size={13} />
            Return
          </button>
        </div>

        {/* Main Split: Sidebar + Active Content Panel */}
        <div className="acc-split" style={{ display: 'flex', gap: '32px', alignItems: 'flex-start' }}>
          {/* Left Sidebar */}
          <div style={{ width: '230px', flexShrink: 0, display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <div
              style={{
                fontSize: '9.5px',
                fontWeight: '600',
                color: '#52525b',
                fontFamily: mono,
                textTransform: 'uppercase',
                letterSpacing: '0.12em',
                padding: '0 12px 8px 12px',
              }}
            >
              Configuration
            </div>
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  type="button"
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={!isActive ? 'acc-tab-hover' : ''}
                  style={{
                    position: 'relative',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '11px',
                    width: '100%',
                    textAlign: 'left',
                    padding: '11px 14px',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    fontSize: '13px',
                    fontWeight: isActive ? '600' : '500',
                    fontFamily: sans,
                    letterSpacing: '-0.01em',
                    color: isActive ? '#ffffff' : '#a1a1aa',
                    background: isActive ? '#0a0f0d' : 'transparent',
                    border: isActive ? '1px solid rgba(16, 185, 129, 0.45)' : '1px solid transparent',
                    transition: 'all 0.18s ease',
                  }}
                >
                  {isActive && (
                    <span
                      style={{
                        position: 'absolute',
                        left: '-1px',
                        top: '8px',
                        bottom: '8px',
                        width: '2px',
                        borderRadius: '2px',
                        background: '#10b981',
                      }}
                    />
                  )}
                  <Icon size={15} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Main Content Area */}
          {activeTab === 'Billing & Plans' ? (
            <div
              style={{
                flex: 1,
                minWidth: 0,
                border: '1px solid rgba(255, 255, 255, 0.09)',
                borderRadius: '12px',
                overflow: 'hidden',
                background: '#000000',
              }}
            >
              <BillingPage onNavigateToApi={onNavigateToApi} />
            </div>
          ) : (
            <div
              style={{
                position: 'relative',
                flex: 1,
                background: '#060606',
                border: '1px solid rgba(255, 255, 255, 0.09)',
                borderRadius: '12px',
                padding: '32px',
                minWidth: 0,
              }}
            >
              <CornerReticles />

              {activeTab === 'Profile' && (
                <div>
                  <div style={{ marginBottom: '28px', paddingBottom: '18px', borderBottom: '1px solid rgba(255, 255, 255, 0.06)' }}>
                    <div style={{ fontFamily: mono, fontSize: '9.5px', color: '#10b981', letterSpacing: '0.1em', marginBottom: '6px', fontWeight: '700' }}>
                      01 // OPERATOR PROFILE
                    </div>
                    <h3 style={{ fontSize: '18px', fontWeight: '650', color: '#ffffff', letterSpacing: '-0.025em', margin: 0 }}>
                      Public Profile
                    </h3>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '20px', marginBottom: '30px' }}>
                    <div
                      style={{
                        width: '68px',
                        height: '68px',
                        borderRadius: '10px',
                        background: '#0d0d0d',
                        border: '1px solid rgba(255, 255, 255, 0.2)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '20px',
                        fontWeight: '700',
                        fontFamily: mono,
                        letterSpacing: '0.04em',
                        color: '#ffffff',
                        position: 'relative',
                      }}
                    >
                      FD
                      <span
                        style={{
                          position: 'absolute',
                          bottom: '-3px',
                          right: '-3px',
                          width: '10px',
                          height: '10px',
                          borderRadius: '50%',
                          background: '#10b981',
                          border: '2px solid #060606',
                        }}
                      />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <button
                        type="button"
                        className="acc-outline-btn"
                        style={{
                          background: '#0c0c0c',
                          color: '#ffffff',
                          border: '1px solid rgba(255, 255, 255, 0.16)',
                          padding: '8px 14px',
                          borderRadius: '7px',
                          fontSize: '12.5px',
                          fontWeight: '600',
                          fontFamily: sans,
                          cursor: 'pointer',
                          transition: 'all 0.18s ease',
                        }}
                      >
                        Change Avatar
                      </button>
                      <span style={{ fontFamily: mono, fontSize: '10px', color: '#71717a' }}>
                        PNG, JPG or SVG · Max 2MB
                      </span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', maxWidth: '420px' }}>
                    <div>
                      <label
                        style={{
                          display: 'block',
                          fontSize: '10px',
                          color: '#a1a1aa',
                          fontWeight: '600',
                          fontFamily: mono,
                          textTransform: 'uppercase',
                          letterSpacing: '0.08em',
                          marginBottom: '8px',
                        }}
                      >
                        Display Name
                      </label>
                      <input
                        type="text"
                        defaultValue="Founder"
                        className="acc-input"
                        style={{
                          width: '100%',
                          background: '#000000',
                          border: '1px solid rgba(255, 255, 255, 0.12)',
                          padding: '11px 14px',
                          borderRadius: '8px',
                          color: '#ffffff',
                          outline: 'none',
                          fontSize: '13.5px',
                          fontFamily: sans,
                          boxSizing: 'border-box',
                          transition: 'border-color 0.18s ease',
                        }}
                      />
                    </div>
                    <div>
                      <label
                        style={{
                          display: 'block',
                          fontSize: '10px',
                          color: '#a1a1aa',
                          fontWeight: '600',
                          fontFamily: mono,
                          textTransform: 'uppercase',
                          letterSpacing: '0.08em',
                          marginBottom: '8px',
                        }}
                      >
                        Email Address
                      </label>
                      <input
                        type="email"
                        defaultValue="admin@streetai.io"
                        className="acc-input"
                        style={{
                          width: '100%',
                          background: '#000000',
                          border: '1px solid rgba(255, 255, 255, 0.12)',
                          padding: '11px 14px',
                          borderRadius: '8px',
                          color: '#ffffff',
                          outline: 'none',
                          fontSize: '13px',
                          fontFamily: mono,
                          boxSizing: 'border-box',
                          transition: 'border-color 0.18s ease',
                        }}
                      />
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginTop: '6px' }}>
                      <button
                        type="button"
                        onClick={handleSave}
                        className="acc-primary-btn"
                        style={{
                          background: '#10b981',
                          color: '#000000',
                          border: 'none',
                          padding: '11px 22px',
                          borderRadius: '8px',
                          fontSize: '13px',
                          fontWeight: '700',
                          fontFamily: sans,
                          cursor: 'pointer',
                          transition: 'all 0.18s ease',
                        }}
                      >
                        Save Changes
                      </button>
                      {savedNotice && (
                        <span style={{ fontFamily: mono, fontSize: '11px', color: '#10b981' }}>
                          // CHANGES SAVED
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'Account Settings' && (
                <div>
                  <div style={{ marginBottom: '28px', paddingBottom: '18px', borderBottom: '1px solid rgba(255, 255, 255, 0.06)' }}>
                    <div style={{ fontFamily: mono, fontSize: '9.5px', color: '#10b981', letterSpacing: '0.1em', marginBottom: '6px', fontWeight: '700' }}>
                      02 // SECURITY PROTOCOL
                    </div>
                    <h3 style={{ fontSize: '18px', fontWeight: '650', color: '#ffffff', letterSpacing: '-0.025em', margin: 0 }}>
                      Security &amp; Preferences
                    </h3>
                  </div>

                  <div
                    style={{
                      background: '#0a0a0a',
                      border: '1px solid rgba(255, 255, 255, 0.08)',
                      borderRadius: '10px',
                      padding: '22px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '20px',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
                        <span style={{ fontSize: '14.5px', fontWeight: '600', color: '#ffffff' }}>
                          Two-Factor Authentication
                        </span>
                        <span
                          style={{
                            fontFamily: mono,
                            fontSize: '9.5px',
                            fontWeight: '700',
                            padding: '2px 7px',
                            borderRadius: '4px',
                            background: twoFAEnabled ? '#10b981' : 'rgba(255,255,255,0.06)',
                            color: twoFAEnabled ? '#000000' : '#a1a1aa',
                            border: '1px solid rgba(255,255,255,0.14)',
                          }}
                        >
                          {twoFAEnabled ? 'ACTIVE' : 'INACTIVE'}
                        </span>
                      </div>
                      <div style={{ fontSize: '12.5px', color: '#71717a', lineHeight: 1.5 }}>
                        Add an extra layer of cryptographic verification to your operator account.
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTwoFAEnabled((prev) => !prev)}
                      className={twoFAEnabled ? 'acc-outline-btn' : 'acc-primary-btn'}
                      style={{
                        background: twoFAEnabled ? 'transparent' : '#10b981',
                        color: twoFAEnabled ? '#ffffff' : '#000000',
                        border: twoFAEnabled ? '1px solid rgba(255,255,255,0.22)' : 'none',
                        padding: '9px 16px',
                        borderRadius: '7px',
                        fontSize: '12.5px',
                        fontWeight: '700',
                        fontFamily: sans,
                        cursor: 'pointer',
                        transition: 'all 0.18s ease',
                      }}
                    >
                      {twoFAEnabled ? 'Disable 2FA' : 'Enable 2FA'}
                    </button>
                  </div>
                </div>
              )}

              {activeTab === 'Analytics' && (
                <div>
                  <div style={{ marginBottom: '28px', paddingBottom: '18px', borderBottom: '1px solid rgba(255, 255, 255, 0.06)' }}>
                    <div style={{ fontFamily: mono, fontSize: '9.5px', color: '#10b981', letterSpacing: '0.1em', marginBottom: '6px', fontWeight: '700' }}>
                      03 // LIVE USAGE TELEMETRY
                    </div>
                    <h3 style={{ fontSize: '18px', fontWeight: '650', color: '#ffffff', letterSpacing: '-0.025em', margin: 0 }}>
                      Workspace Usage ({billingSnap.monthKey})
                    </h3>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
                    <div style={{ background: '#0a0a0a', border: '1px solid rgba(255, 255, 255, 0.08)', borderRadius: '10px', padding: '22px' }}>
                      <div style={{ fontSize: '10px', color: '#71717a', fontWeight: '600', fontFamily: mono, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '12px' }}>
                        Scans Executed This Month
                      </div>
                      <div style={{ fontSize: '32px', fontWeight: '700', fontFamily: mono, letterSpacing: '-0.04em', fontVariantNumeric: 'tabular-nums', color: '#ffffff' }}>
                        {billingSnap.scansUsed}
                        <span style={{ fontSize: '14px', color: '#71717a', marginLeft: '6px' }}>
                          / {billingSnap.plan === 'premium' ? '∞' : billingSnap.scanLimit}
                        </span>
                      </div>
                      <div style={{ fontSize: '12px', color: '#10b981', fontFamily: mono, marginTop: '8px' }}>
                        Active Plan: {billingSnap.plan.toUpperCase()}
                      </div>
                    </div>

                    <div style={{ background: '#0a0a0a', border: '1px solid rgba(255, 255, 255, 0.08)', borderRadius: '10px', padding: '22px' }}>
                      <div style={{ fontSize: '10px', color: '#71717a', fontWeight: '600', fontFamily: mono, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '12px' }}>
                        Enterprise API License
                      </div>
                      <div style={{ fontSize: '24px', fontWeight: '700', fontFamily: mono, letterSpacing: '-0.03em', color: apiSnap.status === 'approved' ? '#10b981' : '#ffffff' }}>
                        {apiSnap.status === 'approved' ? 'APPROVED' : apiSnap.status === 'pending' ? 'PENDING' : 'LOCKED'}
                      </div>
                      <div style={{ fontSize: '12px', color: '#71717a', marginTop: '10px' }}>
                        {apiSnap.requestId ? `Ticket: ${apiSnap.requestId}` : 'Separate license from $499/mo'}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&display=swap');

        .acc-return-btn:hover, .acc-outline-btn:hover {
          background: rgba(255, 255, 255, 0.09) !important;
          border-color: rgba(255, 255, 255, 0.3) !important;
          color: #ffffff !important;
        }
        .acc-primary-btn:hover {
          background: #34d399 !important;
          transform: translateY(-1px);
        }
        .acc-tab-hover:hover {
          background: rgba(255, 255, 255, 0.04) !important;
          color: #e4e4e7 !important;
        }
        .acc-input:focus {
          border-color: rgba(16, 185, 129, 0.55) !important;
        }
        @media (max-width: 820px) {
          .acc-split { flex-direction: column; }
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