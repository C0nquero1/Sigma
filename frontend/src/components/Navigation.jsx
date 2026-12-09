import React, { useState, useEffect } from 'react';
import UserProfile from './UserProfile';
import BrandMark from './BrandMark';

const sans = "'Inter', 'SF Pro Display', -apple-system, BlinkMacSystemFont, sans-serif";
const mono = "'JetBrains Mono', 'Geist Mono', ui-monospace, SFMono-Regular, monospace";

/* --- Bold Modernist Architectural SVG Icons --- */
const SigmaMark = ({ size = 17 }) => <BrandMark size={size} />;

const NavItem = ({ icon, label, isActive, onClick, navExpanded }) => {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <div
      onClick={onClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      title={!navExpanded ? label : undefined}
      style={{
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        width: navExpanded ? 'auto' : '42px',
        height: '42px',
        padding: navExpanded ? '0 12px' : '0',
        margin: navExpanded ? '0 12px' : '0 auto',
        justifyContent: navExpanded ? 'flex-start' : 'center',
        cursor: 'pointer',
        borderRadius: '10px',
        background: isActive
          ? 'rgba(16, 185, 129, 0.09)'
          : isHovered
          ? 'rgba(255, 255, 255, 0.05)'
          : 'transparent',
        border: isActive
          ? '1.5px solid #10b981'
          : isHovered
          ? '1.5px solid rgba(255, 255, 255, 0.12)'
          : '1.5px solid transparent',
        boxShadow: isActive
          ? '0 0 14px rgba(16, 185, 129, 0.2), inset 0 0 8px rgba(16, 185, 129, 0.08)'
          : 'none',
        color: isActive ? '#ffffff' : isHovered ? '#ffffff' : '#a1a1aa',
        transition: 'all 0.18s ease',
        fontFamily: sans,
        boxSizing: 'border-box',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        {icon(isActive)}
      </div>

      {navExpanded && (
        <span
          style={{
            marginLeft: '12px',
            fontSize: '13px',
            fontWeight: isActive ? '650' : '500',
            color: isActive ? '#ffffff' : isHovered ? '#f4f4f5' : '#a1a1aa',
            whiteSpace: 'nowrap',
            letterSpacing: '-0.01em',
          }}
        >
          {label}
        </span>
      )}
    </div>
  );
};

export default function Navigation({ navExpanded, setNavExpanded, activePage, setActivePage, setCanvasMode }) {
  const [logoHovered, setLogoHovered] = useState(false);
  const [isMobile, setIsMobile] = useState(() => (typeof window !== 'undefined' ? window.innerWidth <= 768 : false));
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const icons = {
    command: (active) => (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="square" strokeLinejoin="miter">
        <polygon points="12,2.5 20.5,7.3 20.5,16.7 12,21.5 3.5,16.7 3.5,7.3" />
        <circle cx="12" cy="12" r="2.5" fill={active ? '#10b981' : 'currentColor'} stroke="none" />
        <path d="M12 2.5V6.5M12 17.5V21.5M3.5 7.3L7 9.3M20.5 7.3L17 9.3" strokeOpacity="0.65" />
      </svg>
    ),
    business: (active) => (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="square" strokeLinejoin="miter">
        <rect x="3.5" y="4" width="17" height="16" rx="1.5" />
        <path d="M7.5 15V11M12 15V8.5M16.5 15V12.5" stroke={active ? '#10b981' : 'currentColor'} strokeWidth="2.35" />
        <path d="M3.5 18H20.5" strokeOpacity="0.45" />
      </svg>
    ),
    export: (active) => (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="square" strokeLinejoin="miter">
        <path d="M4 15.5V19.5H20V15.5" />
        <path d="M12 4.5V15" stroke={active ? '#10b981' : 'currentColor'} strokeWidth="2.35" />
        <polyline points="8 11.5 12 15.5 16 11.5" stroke={active ? '#10b981' : 'currentColor'} strokeWidth="2.35" />
      </svg>
    ),
    api: (active) => (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="square" strokeLinejoin="miter">
        <rect x="3.5" y="4.5" width="17" height="15" rx="1.5" />
        <polyline points="8 9.5 11 12 8 14.5" stroke={active ? '#10b981' : 'currentColor'} strokeWidth="2.35" />
        <line x1="13" y1="14.5" x2="16.5" y2="14.5" stroke={active ? '#10b981' : 'currentColor'} strokeWidth="2.35" />
      </svg>
    ),
    about: (active) => (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="square">
        <rect x="3.5" y="3.5" width="17" height="17" rx="1.5" />
        <line x1="12" y1="11.5" x2="12" y2="16.5" stroke={active ? '#10b981' : 'currentColor'} strokeWidth="2.3" />
        <rect x="11" y="7.2" width="2" height="2" fill={active ? '#10b981' : 'currentColor'} stroke="none" />
      </svg>
    ),
    docs: (active) => (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="square">
        <rect x="4.5" y="3.5" width="15" height="17" rx="1.5" />
        <line x1="8.5" y1="8.5" x2="15.5" y2="8.5" stroke={active ? '#10b981' : 'currentColor'} strokeWidth="2.3" />
        <line x1="8.5" y1="12.5" x2="15.5" y2="12.5" strokeOpacity="0.8" />
        <line x1="8.5" y1="16.5" x2="12.5" y2="16.5" strokeOpacity="0.8" />
      </svg>
    ),
    support: (active) => (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="square">
        <circle cx="12" cy="12" r="8.5" />
        <circle cx="12" cy="12" r="3" stroke={active ? '#10b981' : 'currentColor'} strokeWidth="2.3" />
        <path d="M12 3.5V9M12 15V20.5M3.5 12H9M15 12H20.5" strokeOpacity="0.65" />
      </svg>
    ),
    account: (active) => (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="square">
        <circle cx="12" cy="8.5" r="3.4" stroke={active ? '#10b981' : 'currentColor'} />
        <path d="M4.5 20C4.5 16.2 7.8 14 12 14C16.2 14 19.5 16.2 19.5 20" />
      </svg>
    ),
    menu: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="square">
        <line x1="4" y1="7" x2="20" y2="7" />
        <line x1="4" y1="12" x2="20" y2="12" />
        <line x1="4" y1="17" x2="14" y2="17" />
      </svg>
    ),
    panelToggle: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="square">
        <rect x="3.5" y="4" width="17" height="16" rx="1.5" />
        <line x1="9.5" y1="4" x2="9.5" y2="20" />
      </svg>
    ),
  };

  /* ============================================================================
     MOBILE BOTTOM NAVIGATION BAR (ONLY RENDERED AT <= 768px)
     ============================================================================ */
  if (isMobile) {
    const isMoreActive = mobileMenuOpen || ['Settings', 'Billing', 'About', 'Documentation', 'Support'].includes(activePage);
    const mobileTabs = [
      {
        id: 'Command',
        label: 'Deck',
        icon: icons.command,
        onClick: () => {
          setMobileMenuOpen(false);
          setActivePage('Command');
          setCanvasMode('map');
        },
      },
      {
        id: 'Business',
        label: 'Business',
        icon: icons.business,
        onClick: () => {
          setMobileMenuOpen(false);
          setActivePage('Business');
        },
      },
      {
        id: 'Export',
        label: 'Export',
        icon: icons.export,
        onClick: () => {
          setMobileMenuOpen(false);
          setActivePage('Export');
        },
      },
      {
        id: 'API',
        label: 'API',
        icon: icons.api,
        onClick: () => {
          setMobileMenuOpen(false);
          setActivePage('API');
        },
      },
      {
        id: 'More',
        label: 'More',
        icon: icons.account,
        onClick: () => setMobileMenuOpen((prev) => !prev),
      },
    ];

    return (
      <>
        {/* Slide-up More / Account Sheet */}
        {mobileMenuOpen && (
          <div
            onClick={() => setMobileMenuOpen(false)}
            style={{
              position: 'fixed',
              inset: 0,
              bottom: 'calc(58px + env(safe-area-inset-bottom))',
              background: 'rgba(0, 0, 0, 0.72)',
              backdropFilter: 'blur(8px)',
              zIndex: 119,
              display: 'flex',
              alignItems: 'flex-end',
              padding: '12px',
              boxSizing: 'border-box',
              fontFamily: sans,
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                width: '100%',
                background: '#050807',
                border: '1px solid rgba(255, 255, 255, 0.14)',
                borderRadius: '14px',
                padding: '14px',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
                boxShadow: '0 -12px 44px rgba(0, 0, 0, 0.9)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px 8px 10px 8px', borderBottom: '1px solid rgba(255,255,255,0.08)', marginBottom: '4px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <SigmaMark size={15} />
                  <span style={{ fontSize: '13.5px', fontWeight: '700', color: '#ffffff' }}>1ntegr</span>
                  <span style={{ fontFamily: mono, fontSize: '9px', color: '#10b981', background: 'rgba(2,44,22,0.55)', border: '1px solid rgba(16,185,129,0.35)', padding: '1px 5px', borderRadius: '4px', fontWeight: '700' }}>
                    LIVE
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  style={{ background: 'transparent', border: '1px solid rgba(255,255,255,0.14)', borderRadius: '6px', color: '#a1a1aa', fontFamily: mono, fontSize: '10px', padding: '3px 8px', cursor: 'pointer' }}
                >
                  CLOSE
                </button>
              </div>

              {[
                { id: 'Settings', label: 'Account Settings & Billing', sub: 'Profile, Plans & 30% Coupon', icon: icons.account },
                { id: 'About', label: 'About Platform', sub: '1ntegr overview', icon: icons.about },
                { id: 'Documentation', label: 'Documentation', sub: 'API & architecture docs', icon: icons.docs },
                { id: 'Support', label: 'Support & FAQ', sub: 'Ground-truth clarity', icon: icons.support },
              ].map((item) => {
                const act = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setActivePage(item.id);
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      width: '100%',
                      textAlign: 'left',
                      padding: '11px 12px',
                      borderRadius: '9px',
                      background: act ? 'rgba(16, 185, 129, 0.1)' : '#0a0c0b',
                      border: act ? '1px solid rgba(16, 185, 129, 0.45)' : '1px solid rgba(255, 255, 255, 0.06)',
                      color: act ? '#ffffff' : '#d4d4d8',
                      cursor: 'pointer',
                      fontFamily: sans,
                    }}
                  >
                    <span style={{ display: 'flex', color: act ? '#10b981' : '#a1a1aa' }}>{item.icon(act)}</span>
                    <span style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                      <span style={{ fontSize: '13px', fontWeight: '600', color: '#ffffff' }}>{item.label}</span>
                      <span style={{ fontSize: '10.5px', color: '#71717a', fontFamily: mono }}>{item.sub}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Fixed Bottom Tab Bar */}
        <nav
          style={{
            position: 'fixed',
            left: 0,
            right: 0,
            bottom: 0,
            height: 'calc(58px + env(safe-area-inset-bottom))',
            paddingBottom: 'env(safe-area-inset-bottom)',
            background: 'rgba(4, 6, 5, 0.96)',
            backdropFilter: 'blur(18px)',
            borderTop: '1px solid rgba(255, 255, 255, 0.1)',
            display: 'grid',
            gridTemplateColumns: 'repeat(5, 1fr)',
            alignItems: 'center',
            zIndex: 120,
            boxSizing: 'border-box',
            fontFamily: sans,
          }}
        >
          {mobileTabs.map((tab) => {
            const isAct = tab.id === 'More' ? isMoreActive : activePage === tab.id && !mobileMenuOpen;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={tab.onClick}
                style={{
                  height: '58px',
                  background: 'transparent',
                  border: 'none',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '4px',
                  cursor: 'pointer',
                  color: isAct ? '#10b981' : '#71717a',
                  position: 'relative',
                  padding: 0,
                }}
              >
                {isAct && (
                  <span
                    style={{
                      position: 'absolute',
                      top: 0,
                      width: '26px',
                      height: '2px',
                      borderRadius: '0 0 3px 3px',
                      background: '#10b981',
                    }}
                  />
                )}
                <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {tab.icon(isAct)}
                </span>
                <span style={{ fontSize: '9.5px', fontWeight: isAct ? '700' : '500', fontFamily: mono, letterSpacing: '0.02em' }}>
                  {tab.label}
                </span>
              </button>
            );
          })}
        </nav>
      </>
    );
  }

  /* ============================================================================
     DESKTOP SIDEBAR (100% UNCHANGED)
     ============================================================================ */
  return (
    <div
      style={{
        width: navExpanded ? '240px' : '64px',
        minWidth: navExpanded ? '240px' : '64px',
        background: '#000000',
        borderRight: '1px solid rgba(255, 255, 255, 0.08)',
        display: 'flex',
        flexDirection: 'column',
        transition: 'width 0.28s cubic-bezier(0.2, 0.8, 0.2, 1), min-width 0.28s cubic-bezier(0.2, 0.8, 0.2, 1)',
        height: '100vh',
        overflow: 'hidden',
        paddingBottom: '16px',
        boxSizing: 'border-box',
        zIndex: 50,
        fontFamily: sans,
      }}
    >
      {/* 1. TOP BRAND HEADER */}
      <div
        onClick={() => setNavExpanded(!navExpanded)}
        onMouseEnter={() => setLogoHovered(true)}
        onMouseLeave={() => setLogoHovered(false)}
        title={navExpanded ? 'Collapse navigation' : 'Expand navigation'}
        style={{
          height: '64px',
          display: 'flex',
          alignItems: 'center',
          padding: navExpanded ? '0 16px' : '0',
          justifyContent: navExpanded ? 'space-between' : 'center',
          cursor: 'pointer',
          borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
          marginBottom: '18px',
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
          <div
            style={{
              position: 'relative',
              width: '34px',
              height: '34px',
              borderRadius: '8px',
              border: logoHovered ? '1.5px solid #10b981' : '1.5px solid rgba(255, 255, 255, 0.16)',
              background: '#070908',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              transition: 'border-color 0.2s ease',
            }}
          >
            <div style={{ position: 'absolute', opacity: logoHovered ? 0 : 1, transition: 'opacity 0.18s', display: 'flex' }}>
              <SigmaMark size={17} />
            </div>
            <div style={{ position: 'absolute', opacity: logoHovered ? 1 : 0, transition: 'opacity 0.18s', color: '#ffffff', display: 'flex' }}>
              {navExpanded ? icons.panelToggle : icons.menu}
            </div>
          </div>

          {navExpanded && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', overflow: 'hidden' }}>
              <span
                style={{
                  fontSize: '15px',
                  fontWeight: '700',
                  letterSpacing: '-0.03em',
                  color: '#ffffff',
                  fontFamily: sans,
                  whiteSpace: 'nowrap',
                }}
              >
                1ntegr
              </span>
              <span
                style={{
                  fontFamily: mono,
                  fontSize: '9px',
                  fontWeight: '700',
                  color: '#10b981',
                  background: 'rgba(2, 44, 22, 0.55)',
                  border: '1px solid rgba(16, 185, 129, 0.32)',
                  padding: '2px 5px',
                  borderRadius: '4px',
                  letterSpacing: '0.08em',
                }}
              >
                LIVE
              </span>
            </div>
          )}
        </div>

        {navExpanded && (
          <div style={{ color: logoHovered ? '#ffffff' : '#71717a', display: 'flex', transition: 'color 0.2s' }}>
            {icons.panelToggle}
          </div>
        )}
      </div>

      {/* 2. PRIMARY NAVIGATION */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        {navExpanded && (
          <div
            style={{
              padding: '0 22px',
              fontSize: '9.5px',
              fontWeight: '600',
              color: '#52525b',
              textTransform: 'uppercase',
              letterSpacing: '0.12em',
              marginBottom: '4px',
              fontFamily: mono,
            }}
          >
            Workspace
          </div>
        )}
        <NavItem
          icon={icons.command}
          label="Command Deck"
          isActive={activePage === 'Command'}
          onClick={() => {
            setActivePage('Command');
            setCanvasMode('map');
          }}
          navExpanded={navExpanded}
        />
        <NavItem
          icon={icons.business}
          label="Business Intel"
          isActive={activePage === 'Business'}
          onClick={() => setActivePage('Business')}
          navExpanded={navExpanded}
        />
        <NavItem
          icon={icons.export}
          label="Export Data"
          isActive={activePage === 'Export'}
          onClick={() => setActivePage('Export')}
          navExpanded={navExpanded}
        />
        <NavItem
          icon={icons.api}
          label="API Keys"
          isActive={activePage === 'API'}
          onClick={() => setActivePage('API')}
          navExpanded={navExpanded}
        />
      </div>

      {/* Spacer pushes Resources & User Profile to the bottom */}
      <div style={{ flex: 1 }} />

      {/* 3. RESOURCES SECTION */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '12px' }}>
        {navExpanded && (
          <div
            style={{
              padding: '0 22px',
              fontSize: '9.5px',
              fontWeight: '600',
              color: '#52525b',
              textTransform: 'uppercase',
              letterSpacing: '0.12em',
              marginBottom: '4px',
              fontFamily: mono,
            }}
          >
            Resources
          </div>
        )}
        <NavItem
          icon={icons.about}
          label="About Platform"
          isActive={activePage === 'About'}
          onClick={() => setActivePage('About')}
          navExpanded={navExpanded}
        />
        <NavItem
          icon={icons.docs}
          label="Documentation"
          isActive={activePage === 'Documentation'}
          onClick={() => setActivePage('Documentation')}
          navExpanded={navExpanded}
        />
        <NavItem
          icon={icons.support}
          label="Support"
          isActive={activePage === 'Support'}
          onClick={() => setActivePage('Support')}
          navExpanded={navExpanded}
        />
      </div>

      <div style={{ height: '1px', background: 'rgba(255, 255, 255, 0.06)', margin: '0 12px 12px 12px' }} />
      <UserProfile navExpanded={navExpanded} setActivePage={setActivePage} />
    </div>
  );
}