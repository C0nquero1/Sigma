import React, { useState, useEffect, useRef } from 'react';
import { ArrowRight, Menu, X, ChevronDown, Check, CornerDownLeft } from 'lucide-react';
import BrandMark from '../components/BrandMark';
import FeaturedBadges from '../components/FeaturedBadges';

const sans = "'Inter', 'SF Pro Display', -apple-system, BlinkMacSystemFont, sans-serif";
const mono = "'JetBrains Mono', 'Geist Mono', ui-monospace, SFMono-Regular, monospace";

/* --- Sleek Custom Modernist Architectural SVG Icons --- */
const SigmaMark = ({ size = 18 }) => <BrandMark size={size} />;

const IconSensorGrid = ({ size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="12" cy="12" r="2.2" fill="#10b981" />
    <circle cx="12" cy="12" r="6.5" stroke="currentColor" strokeWidth="1.3" strokeDasharray="2.5 2.5" />
    <circle cx="12" cy="12" r="10.2" stroke="currentColor" strokeWidth="1.1" strokeOpacity="0.45" />
    <path d="M12 1.8V4.5M12 19.5V22.2M1.8 12H4.5M19.5 12H22.2" stroke="currentColor" strokeWidth="1.3" />
  </svg>
);

const IconCashPulse = ({ size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="2.5" y="4.5" width="19" height="15" rx="2" stroke="currentColor" strokeWidth="1.3" strokeOpacity="0.6" />
    <path d="M5.5 14.5L9.5 10.5L13 13L18.5 7.5" stroke="#10b981" strokeWidth="1.8" strokeLinecap="square" />
    <path d="M15.5 7.5H18.5V10.5" stroke="#10b981" strokeWidth="1.8" strokeLinecap="square" />
    <circle cx="5.5" cy="14.5" r="1.2" fill="currentColor" />
  </svg>
);

const IconSpatialCore = ({ size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <polygon points="12,2.2 20.5,7.1 20.5,16.9 12,21.8 3.5,16.9 3.5,7.1" stroke="currentColor" strokeWidth="1.3" />
    <polygon points="12,6.5 16.8,9.3 16.8,14.7 12,17.5 7.2,14.7 7.2,9.3" stroke="#10b981" strokeWidth="1.3" />
    <path d="M12 2.2V6.5M20.5 7.1L16.8 9.3M3.5 7.1L7.2 9.3M12 17.5V21.8" stroke="currentColor" strokeWidth="1.1" strokeOpacity="0.55" />
  </svg>
);

const IconDeltaVerify = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M12 3.5L21 19.5H3L12 3.5Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="miter" />
    <path d="M12 9.5V14" stroke="#10b981" strokeWidth="1.6" />
    <rect x="11.2" y="15.8" width="1.6" height="1.6" fill="#10b981" />
  </svg>
);

const IconCitationSeal = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="4" y="3" width="16" height="18" rx="1.5" stroke="currentColor" strokeWidth="1.3" />
    <path d="M8 8.5H16M8 12H13.5" stroke="currentColor" strokeWidth="1.3" strokeOpacity="0.7" />
    <path d="M8.5 16L10.5 18L15.5 13.5" stroke="#10b981" strokeWidth="1.7" strokeLinecap="square" />
  </svg>
);

/* --- Rotating Multi-Category Hero Prompts --- */
const HERO_PROMPTS = [
  {
    category: 'CASHFLOW & VELOCITY',
    code: '01',
    prompt: 'Map live hourly cash velocity across Oxford Street, London right now',
    tag: 'Real-time local inflow vs. daily benchmark',
  },
  {
    category: 'LIVE BUYERS & FOOTFALL',
    code: '02',
    prompt: 'How many active buyers are on the ground at Shibuya Crossing right now?',
    tag: 'Active buyers, dwell time & live crowd phase',
  },
  {
    category: 'REALITY DELTA & PRICING',
    code: '03',
    prompt: 'Compare live street clearing prices vs. online listings in Namdaemun Market, Seoul',
    tag: 'Expose price drift against stale assumptions',
  },
  {
    category: 'CORRIDOR & SITE ENTRY',
    code: '04',
    prompt: 'Evaluate peak trading windows and buyer conversion on Nørrebrogade, Copenhagen',
    tag: 'Before signing a lease or opening a branch',
  },
  {
    category: 'INVENTORY & STOCKOUT',
    code: '05',
    prompt: 'Track wholesale apparel turnover and restock pressure in San Victorino, Bogotá',
    tag: 'Days inventory outstanding & demand spikes',
  },
  {
    category: 'SETTLEMENT & LIQUIDITY',
    code: '06',
    prompt: 'Measure cash-to-digital settlement split and liquidity in Souk Semmarine, Marrakech',
    tag: 'In-transit float, CICO rails & clearing speed',
  },
];

/* --- 3-Column Sensor Architecture --- */
const SENSOR_COLUMNS = [
  {
    index: '01',
    title: 'Physical & Mobility Sensors',
    icon: IconSensorGrid,
    summary: 'Measures real human movement, crowd density, and corridor reach without deploying hardware.',
    signals: [
      'Cellular & commercial RF signal density',
      'Live pedestrian & vehicular kinematics',
      'Observed venue occupancy & dwell histograms',
      'Transit hub, crossing & micro-mobility telemetry',
      'Public optical feeds & spatial flow dynamics, and more',
    ],
  },
  {
    index: '02',
    title: 'Commerce & Settlement Rails',
    icon: IconCashPulse,
    summary: 'Captures what people are actually paying on the street and how liquidity clears.',
    signals: [
      'Live localized retail & wholesale clearing prices',
      'Verified multi-sector basket & ticket distributions',
      'Cash-in / cash-out (CICO) node & financial switch health',
      'Sovereign interbank & live OTC liquidity spreads',
      'Observed merchant density & active trading schedules, and more',
    ],
  },
  {
    index: '03',
    title: 'Spatial & Predictive Synthesis',
    icon: IconSpatialCore,
    summary: 'Turns raw multi-sensor telemetry into audited cashflow, Reality Deltas, and executable briefs.',
    signals: [
      'H3 hexagonal spatial indexing & 3D urban footprints',
      'Clock-phase verification (open, ramping, peaking, closed)',
      'Atmospheric & local event-pulse demand elasticity',
      'Trailing 7-day ledger calibration & ML forecasting',
      'Cryptographically hashed Living Citations, and more',
    ],
  },
];

const faqTagStyle = {
  fontFamily: mono,
  fontSize: '10.5px',
  color: '#e4e4e7',
  background: 'rgba(255,255,255,0.06)',
  border: '1px solid rgba(255,255,255,0.1)',
  padding: '1px 5px',
  borderRadius: '4px',
};

/* --- Honest, Physical-Reality FAQs (5 Skeptic Questions, Zero Jargon) --- */
const FAQS = [
  {
    q: 'Do you have people physically counting shoppers on every street?',
    a: (
      <>
        No—and no company could scale globally if it did. Just like Waze measures traffic without standing on every highway and Zillow values homes without entering every living room, 1ntegr triangulates{' '}
        <strong style={{ color: '#ffffff', fontWeight: '600' }}>real-time digital exhaust emitted by physical reality</strong>: live traffic flow and queue sensors, public street cameras, live OTC currency orderbooks, local retail price listings, scanned receipt ledgers, bank/ATM gateway geometry, weather radar, and local clocks.
      </>
    ),
  },
  {
    q: 'How accurate are the numbers really?',
    a: (
      <>
        Accuracy depends on sensor density—which is why 1ntegr never hides behind a single mysterious score. Every metric displays its exact{' '}
        <strong style={{ color: '#ffffff', fontWeight: '600' }}>Provenance Tag</strong> (<span style={faqTagStyle}>Live Sensor</span>,{' '}
        <span style={faqTagStyle}>Corpus Benchmark</span>, or <span style={faqTagStyle}>Sensor Modeled</span>) and its{' '}
        <strong style={{ color: '#ffffff', fontWeight: '600' }}>P25–P75 empirical range</strong>. Direct sensor feeds (FX, street speed, weather, clearing prices) reflect real-time ground conditions; modeled footfall on small undocumented streets represents a physically grounded range built from mapped storefronts, transit, crossings, and congestion.
      </>
    ),
  },
  {
    q: 'Why did a market show 0 live visitors when I checked it?',
    a: (
      <>
        Because it is physically closed right now in its local timezone. Unlike static tools that display the same averages at 3:00 AM and 2:00 PM, 1ntegr locks to the exact legal clock of the street—showing{' '}
        <span style={faqTagStyle}>0</span> live activity after hours while keeping the daytime trading benchmark separate for planning.
      </>
    ),
  },
  {
    q: 'Why use 1ntegr instead of ChatGPT, Google, or a Statista report?',
    a: (
      <>
        General AI models guess from stale training text, and market-research PDFs are often 1–3 years out of date. 1ntegr queries live physical sensors, real-time street FX orderbooks, and current local retail listings at the moment you ask—and shows you the exact{' '}
        <strong style={{ color: '#ffffff', fontWeight: '600' }}>Reality Delta</strong> between outdated static reports and what is happening on the street today.
      </>
    ),
  },
  {
    q: 'How should a business owner actually use this data?',
    a: 'Treat 1ntegr as your live field scout before spending money: validate a new shop location before signing a lease, check your replacement-cost price floor every morning when FX moves, schedule staff and local ads around actual peak conversion windows, and route deliveries around live congestion and weather friction.',
  },
];

/* --- Precision Dot-Matrix & Emerald Grid Background --- */
const MatrixGrid = () => (
  <div
    style={{
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      height: '760px',
      zIndex: 0,
      pointerEvents: 'none',
      display: 'flex',
      justifyContent: 'center',
      overflow: 'hidden',
    }}
  >
    <div
      style={{
        width: '100%',
        maxWidth: '1440px',
        height: '100%',
        position: 'relative',
        backgroundImage:
          'radial-gradient(rgba(255,255,255,0.09) 1px, transparent 1px), linear-gradient(to right, rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.035) 1px, transparent 1px)',
        backgroundSize: '24px 24px, 120px 120px, 120px 120px',
        maskImage: 'radial-gradient(ellipse 85% 75% at 50% 22%, #000 40%, transparent 100%)',
        WebkitMaskImage: 'radial-gradient(ellipse 85% 75% at 50% 22%, #000 40%, transparent 100%)',
      }}
    >
      {/* Subtle restrained dark-emerald architectural glow */}
      <div
        style={{
          position: 'absolute',
          top: '90px',
          right: '8%',
          width: '420px',
          height: '320px',
          background: 'radial-gradient(circle, rgba(6, 78, 59, 0.34) 0%, rgba(2, 44, 22, 0.14) 48%, transparent 75%)',
          filter: 'blur(36px)',
          animation: 'pulseSlow 5s ease-in-out infinite alternate',
        }}
      />
    </div>
  </div>
);

/* --- Architectural Corner Reticle Brackets (Frontier Style) --- */
const CornerReticles = ({ color = 'rgba(16, 185, 129, 0.55)', size = 10 }) => (
  <>
    <span style={{ position: 'absolute', top: -1, left: -1, width: size, height: size, borderTop: `1.5px solid ${color}`, borderLeft: `1.5px solid ${color}`, pointerEvents: 'none' }} />
    <span style={{ position: 'absolute', top: -1, right: -1, width: size, height: size, borderTop: `1.5px solid ${color}`, borderRight: `1.5px solid ${color}`, pointerEvents: 'none' }} />
    <span style={{ position: 'absolute', bottom: -1, left: -1, width: size, height: size, borderBottom: `1.5px solid ${color}`, borderLeft: `1.5px solid ${color}`, pointerEvents: 'none' }} />
    <span style={{ position: 'absolute', bottom: -1, right: -1, width: size, height: size, borderBottom: `1.5px solid ${color}`, borderRight: `1.5px solid ${color}`, pointerEvents: 'none' }} />
  </>
);

export default function Website({ onNavigate, initialSection = null }) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState(0);

  // Swiping Hero Prompt State
  const [promptIndex, setPromptIndex] = useState(0);
  const [isSwiping, setIsSwiping] = useState(false);
  const [userPrompt, setUserPrompt] = useState('');
  const [inputFocused, setInputFocused] = useState(false);
  const [promptHovered, setPromptHovered] = useState(false);
  const inputRef = useRef(null);
  const scrollContainerRef = useRef(null);

  // Swipe smoothly across categories every 4s unless user is typing or hovering
  useEffect(() => {
    if (inputFocused || promptHovered || userPrompt.trim().length > 0) return;
    const interval = setInterval(() => {
      setIsSwiping(true);
      setTimeout(() => {
        setPromptIndex((prev) => (prev + 1) % HERO_PROMPTS.length);
        setIsSwiping(false);
      }, 240);
    }, 4000);
    return () => clearInterval(interval);
  }, [inputFocused, promptHovered, userPrompt]);


  // Jump directly to #docs, #support, or top when launched from Dashboard or hash link
  useEffect(() => {
    const rawTarget = initialSection || (typeof window !== 'undefined' ? window.location.hash.replace('#', '') : '');
    const target = (rawTarget || '').replace(/[^a-zA-Z0-9_-]/g, '');
    const container = scrollContainerRef.current;
    if (!target || !container) return;
    const scrollToTarget = () => {
      if (target === 'top') {
        container.scrollTo({ top: 0, behavior: 'auto' });
        return;
      }
      const el = container.querySelector(`#${target}`) || document.getElementById(target);
      if (!el) return;
      const offset = el.getBoundingClientRect().top - container.getBoundingClientRect().top + container.scrollTop - 72;
      container.scrollTo({ top: Math.max(0, offset), behavior: 'smooth' });
    };
    const raf = requestAnimationFrame(scrollToTarget);
    const t = setTimeout(scrollToTarget, 120);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t);
    };
  }, [initialSection]);

  const activeExample = HERO_PROMPTS[promptIndex];

  // Platform-first entry flow: routes directly into the platform view and arms the auth modal gate
  const enterPlatform = (authMode = 'signup', explicitPrompt = '') => {
    const chosenPrompt = (explicitPrompt || userPrompt || activeExample.prompt).trim();
    try {
      sessionStorage.setItem('sigma_auth_gate', authMode);
      if (chosenPrompt) {
        sessionStorage.setItem('sigma_pending_prompt', chosenPrompt);
      }
    } catch {
      // ignore storage restrictions
    }
    if (onNavigate) {
      onNavigate('platform');
    }
  };

  const handleHeroSubmit = (e) => {
    e.preventDefault();
    enterPlatform('signup', userPrompt.trim() || activeExample.prompt);
  };

  const selectCategory = (idx) => {
    setIsSwiping(true);
    setTimeout(() => {
      setPromptIndex(idx);
      setIsSwiping(false);
    }, 150);
  };

  return (
    <div
      ref={scrollContainerRef}
      className="sigma-scroll"
      onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 20)}
      style={{
        background: '#000000',
        height: '100vh',
        color: '#ffffff',
        fontFamily: sans,
        position: 'relative',
        overflowX: 'hidden',
        overflowY: 'auto',
        scrollBehavior: 'smooth',
      }}
    >
      <MatrixGrid />

      {/* --- Navigation --- */}
      <nav
        className="website-nav"
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          zIndex: 100,
          background: scrolled || mobileMenuOpen ? 'rgba(0, 0, 0, 0.9)' : 'transparent',
          backdropFilter: scrolled || mobileMenuOpen ? 'blur(18px)' : 'none',
          WebkitBackdropFilter: scrolled || mobileMenuOpen ? 'blur(18px)' : 'none',
          borderBottom: scrolled || mobileMenuOpen ? '1px solid rgba(255,255,255,0.08)' : '1px solid transparent',
          transition: 'all 0.25s ease',
        }}
      >
        <div
          className="website-nav-inner"
          style={{
            maxWidth: '1360px',
            margin: '0 auto',
            padding: '18px 5vw',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div
            style={{ display: 'flex', alignItems: 'center', gap: '11px', cursor: 'pointer', flexShrink: 0 }}
            onClick={() => onNavigate && onNavigate('landing')}
          >
            <div
              style={{
                width: '30px',
                height: '30px',
                border: '1px solid rgba(255,255,255,0.22)',
                background: '#070908',
                borderRadius: '6px',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                color: '#fff',
              }}
            >
              <SigmaMark size={16} />
            </div>
            <span style={{ fontSize: '17px', fontWeight: '700', letterSpacing: '-0.03em' }}>1ntegr</span>
            <span
              style={{
                fontFamily: mono,
                fontSize: '10px',
                color: '#10b981',
                border: '1px solid rgba(16, 185, 129, 0.3)',
                background: 'rgba(2, 44, 22, 0.5)',
                padding: '2px 7px',
                borderRadius: '4px',
                letterSpacing: '0.08em',
              }}
            >
              LIVE
            </span>
          </div>

          <div className="desktop-nav" style={{ display: 'flex', gap: '36px', alignItems: 'center' }}>
            {[
              { label: 'How It Works', href: '#sensors' },
              { label: 'Product', href: '#product' },
              { label: 'API', href: '#docs' },
              { label: 'FAQ', href: '#support' },
            ].map((link) => (
              <a
                key={link.label}
                href={link.href}
                style={{ fontSize: '13.5px', color: '#a1a1aa', textDecoration: 'none', fontWeight: '500', transition: 'color 0.2s' }}
                className="nav-link-hover"
              >
                {link.label}
              </a>
            ))}
          </div>

          <div className="desktop-nav" style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
            <button
              onClick={() => enterPlatform('login')}
              style={{
                background: 'transparent',
                border: 'none',
                fontSize: '13.5px',
                color: '#d4d4d8',
                fontWeight: '600',
                cursor: 'pointer',
              }}
              className="nav-link-hover"
            >
              Sign in
            </button>
            <button
              onClick={() => enterPlatform('signup')}
              style={{
                background: '#ffffff',
                color: '#000000',
                border: 'none',
                padding: '9px 20px',
                borderRadius: '100px',
                fontSize: '13.5px',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                transition: 'transform 0.2s ease',
              }}
              className="btn-scale"
            >
              Get Started <ArrowRight size={14} />
            </button>
          </div>

          <button
            type="button"
            className="mobile-nav-toggle"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            style={{
              background: 'rgba(10, 12, 11, 0.9)',
              border: '1px solid rgba(255, 255, 255, 0.14)',
              borderRadius: '8px',
              width: '38px',
              height: '38px',
              color: '#ffffff',
              cursor: 'pointer',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
            aria-label="Toggle Menu"
          >
            {mobileMenuOpen ? <X size={19} /> : <Menu size={19} />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div
            style={{
              background: '#050606',
              borderBottom: '1px solid rgba(255,255,255,0.1)',
              padding: '20px 5vw 28px',
              display: 'flex',
              flexDirection: 'column',
              gap: '18px',
            }}
          >
            {[
              { label: 'How It Works', href: '#sensors' },
              { label: 'Product', href: '#product' },
              { label: 'API', href: '#docs' },
              { label: 'FAQ', href: '#support' },
            ].map((link) => (
              <a
                key={link.label}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                style={{ fontSize: '15px', color: '#e4e4e7', textDecoration: 'none', fontWeight: '500' }}
              >
                {link.label}
              </a>
            ))}
            <div style={{ display: 'flex', gap: '12px', paddingTop: '8px' }}>
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  enterPlatform('login');
                }}
                style={{
                  flex: 1,
                  background: 'transparent',
                  color: '#fff',
                  border: '1px solid rgba(255,255,255,0.2)',
                  padding: '11px',
                  borderRadius: '100px',
                  fontSize: '14px',
                  fontWeight: '600',
                  cursor: 'pointer',
                }}
              >
                Sign in
              </button>
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  enterPlatform('signup');
                }}
                style={{
                  flex: 1,
                  background: '#fff',
                  color: '#000',
                  border: 'none',
                  padding: '11px',
                  borderRadius: '100px',
                  fontSize: '14px',
                  fontWeight: '700',
                  cursor: 'pointer',
                }}
              >
                Get Started
              </button>
            </div>
          </div>
        )}
      </nav>

      {/* --- HERO: Personal Pain Point + Swiping Multi-Category Command Input --- */}
      <main
        className="hero-main"
        style={{
          position: 'relative',
          zIndex: 1,
          maxWidth: '1080px',
          margin: '0 auto',
          padding: '96px 5vw 56px 5vw',
        }}
      >
        <div style={{ maxWidth: '640px', animation: 'fadeInUp 0.7s ease-out backwards' }}>
          {/* Live Telemetry Eyebrow */}
          <div
            className="hero-eyebrow"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '5px 11px',
              borderRadius: '6px',
              border: '1px solid rgba(255,255,255,0.1)',
              background: 'rgba(10, 12, 11, 0.85)',
              marginBottom: '16px',
              maxWidth: '100%',
              boxSizing: 'border-box',
            }}
          >
            <span
              style={{
                width: '6px',
                height: '6px',
                borderRadius: '50%',
                background: '#10b981',
                boxShadow: '0 0 10px rgba(16, 185, 129, 0.8)',
                flexShrink: 0,
              }}
            />
            <span style={{ fontFamily: mono, fontSize: '9.5px', color: '#d4d4d8', letterSpacing: '0.07em', lineHeight: 1.4 }}>
              PHYSICAL REALITY ENGINE // LIVE STREET TELEMETRY
            </span>
          </div>

          {/* Reconstructed Pain-Point Headline */}
          <h1
            className="hero-headline"
            style={{
              fontSize: 'clamp(26px, 2.8vw, 38px)',
              fontWeight: '700',
              lineHeight: '1.14',
              letterSpacing: '-0.035em',
              margin: '0 0 14px 0',
              color: '#ffffff',
            }}
          >
            Stop basing your next move on word-of-mouth and yesterday&apos;s news.
            <span style={{ display: 'block', color: '#a1a1aa', marginTop: '6px' }}>
              See live money moving on any street.
            </span>
          </h1>

          <p
            style={{
              fontSize: '13.5px',
              color: '#a1a1aa',
              lineHeight: '1.58',
              margin: '0 0 24px 0',
              maxWidth: '540px',
              fontWeight: '400',
            }}
          >
            Most commercial decisions still rely on second-hand recommendations, yesterday&apos;s articles,
            or months-old research reports. 1ntegr reads live ground reality—showing active buyers,
            real clearing prices, and hourly cash velocity anywhere on earth.
          </p>

          {/* Interactive Multi-Category Swiping Prompt Box (Full-Width Prompt + Bottom Action Strip) */}
          <form
            onSubmit={handleHeroSubmit}
            onMouseEnter={() => setPromptHovered(true)}
            onMouseLeave={() => setPromptHovered(false)}
            style={{ maxWidth: '580px', marginBottom: '18px' }}
          >
            <div
              className="hero-prompt-box"
              style={{
                position: 'relative',
                background: '#070908',
                border: inputFocused
                  ? '1px solid rgba(16, 185, 129, 0.55)'
                  : '1px solid rgba(255, 255, 255, 0.14)',
                borderRadius: '10px',
                padding: '12px 12px 9px 14px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
                boxShadow: inputFocused
                  ? '0 0 0 1px rgba(16, 185, 129, 0.15), 0 14px 40px rgba(0,0,0,0.85)'
                  : '0 14px 40px rgba(0,0,0,0.75)',
                transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
              }}
            >
              <CornerReticles color={inputFocused ? '#10b981' : 'rgba(16, 185, 129, 0.45)'} size={7} />

              {/* Full-Width Prompt Row (100% Visible, No Truncation) */}
              <div
                onClick={() => inputRef.current && inputRef.current.focus()}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '10px',
                  width: '100%',
                  cursor: 'text',
                }}
              >
                <span
                  style={{
                    fontFamily: mono,
                    fontSize: '12px',
                    color: '#10b981',
                    flexShrink: 0,
                    marginTop: '2px',
                  }}
                >
                  &gt;_
                </span>

                <div style={{ position: 'relative', flex: 1, minWidth: 0, minHeight: '24px' }}>
                  {/* Rotating Full Prompt in Normal Flow so Height Expands Cleanly on Mobile */}
                  <div
                    aria-hidden="true"
                    style={{
                      fontSize: '13.5px',
                      lineHeight: '1.48',
                      color: '#e4e4e7',
                      whiteSpace: 'normal',
                      wordBreak: 'break-word',
                      transition: 'opacity 0.24s ease, transform 0.24s ease',
                      opacity: !userPrompt && !inputFocused ? (isSwiping ? 0 : 1) : 0,
                      transform: !userPrompt && !inputFocused && isSwiping ? 'translateY(-6px)' : 'translateY(0)',
                      pointerEvents: 'none',
                      userSelect: 'none',
                    }}
                  >
                    {activeExample.prompt}
                  </div>

                  {/* Interactive Input Overlaid Across the Full Area */}
                  <input
                    ref={inputRef}
                    type="text"
                    value={userPrompt}
                    onChange={(e) => setUserPrompt(e.target.value)}
                    onFocus={() => setInputFocused(true)}
                    onBlur={() => setInputFocused(false)}
                    placeholder={inputFocused ? 'Ask 1ntegr about any street, corridor, or product...' : ''}
                    aria-label="Ask 1ntegr a live commercial intelligence prompt"
                    className="hero-prompt-input"
                    style={{
                      position: 'absolute',
                      inset: 0,
                      width: '100%',
                      height: '100%',
                      background: 'transparent',
                      border: 'none',
                      outline: 'none',
                      color: '#ffffff',
                      fontSize: '13.5px',
                      lineHeight: '1.48',
                      fontFamily: sans,
                      fontWeight: '450',
                      zIndex: 2,
                      padding: 0,
                    }}
                  />
                </div>
              </div>

              {/* Bottom Action Row Inside Command Bar */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '10px',
                  paddingTop: '9px',
                  borderTop: '1px solid rgba(255, 255, 255, 0.07)',
                }}
              >
                <span
                  style={{
                    fontFamily: mono,
                    fontSize: '9px',
                    fontWeight: '700',
                    color: '#10b981',
                    background: 'rgba(2, 44, 22, 0.7)',
                    border: '1px solid rgba(16, 185, 129, 0.35)',
                    padding: '3px 7px',
                    borderRadius: '4px',
                    letterSpacing: '0.06em',
                    transition: 'opacity 0.24s ease',
                    opacity: isSwiping ? 0.35 : 1,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    minWidth: 0,
                  }}
                >
                  [{activeExample.code}] {activeExample.category}
                </span>

                <button
                  type="submit"
                  style={{
                    background: '#ffffff',
                    color: '#000000',
                    border: 'none',
                    padding: '7px 13px',
                    borderRadius: '6px',
                    fontSize: '12px',
                    fontWeight: '700',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    flexShrink: 0,
                    transition: 'transform 0.18s ease',
                  }}
                  className="btn-scale"
                >
                  Run Scan <CornerDownLeft size={12} />
                </button>
              </div>
            </div>

            {/* Active Category Tag & Swipe Dots Underneath */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '8px',
                marginTop: '9px',
                padding: '0 4px',
              }}
            >
              <span
                style={{
                  fontSize: '11.5px',
                  color: '#71717a',
                  transition: 'opacity 0.24s ease',
                  opacity: isSwiping ? 0.35 : 1,
                }}
              >
                {activeExample.tag}
              </span>

              {/* Interactive Category Swipe Indicators */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                {HERO_PROMPTS.map((item, idx) => (
                  <button
                    key={item.category}
                    type="button"
                    onClick={() => selectCategory(idx)}
                    title={item.category}
                    style={{
                      width: idx === promptIndex ? '16px' : '5px',
                      height: '5px',
                      borderRadius: '100px',
                      border: 'none',
                      padding: 0,
                      cursor: 'pointer',
                      background: idx === promptIndex ? '#10b981' : 'rgba(255,255,255,0.2)',
                      transition: 'all 0.25s ease',
                    }}
                  />
                ))}
              </div>
            </div>
          </form>

          {/* Secondary Action Strip */}
          <div
            className="hero-cta-strip"
            style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap', paddingTop: '4px' }}
          >
            <button
              type="button"
              onClick={() => onNavigate && onNavigate('login')}
              style={{
                background: '#ffffff',
                color: '#000000',
                border: '1px solid #ffffff',
                padding: '9px 18px',
                borderRadius: '100px',
                fontSize: '12.5px',
                fontWeight: '600',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                transition: 'all 0.2s',
              }}
              className="btn-scale"
            >
              Sign in <ArrowRight size={13} />
            </button>
            <a
              href="#sensors"
              style={{
                color: '#a1a1aa',
                textDecoration: 'none',
                fontSize: '12.5px',
                fontWeight: '500',
                padding: '8px 4px',
              }}
              className="nav-link-hover"
            >
              See how 1ntegr verifies ground truth
            </a>
          </div>
        </div>
      </main>

      {/* --- SECTION 2: "Nobody believes a landing page. Everyone believes their own eyes." --- */}
      <section
        id="proof"
        style={{
          position: 'relative',
          zIndex: 1,
          background: '#030404',
          borderTop: '1px solid rgba(255,255,255,0.08)',
          padding: '56px 5vw',
        }}
      >
        <div style={{ maxWidth: '1080px', margin: '0 auto' }}>
          <div style={{ maxWidth: '580px', marginBottom: '28px' }}>
            <div style={{ fontFamily: mono, fontSize: '9.5px', color: '#10b981', letterSpacing: '0.1em', marginBottom: '9px' }}>
              ■ WHY IT WORKS [01]
            </div>
            <h2
              style={{
                fontSize: 'clamp(22px, 2.2vw, 28px)',
                fontWeight: '700',
                letterSpacing: '-0.03em',
                lineHeight: '1.15',
                margin: '0 0 10px 0',
                color: '#ffffff',
              }}
            >
              Nobody believes a landing page.
              <br />
              <span style={{ color: '#a1a1aa' }}>Everyone believes their own eyes.</span>
            </h2>
            <p style={{ fontSize: '13px', color: '#a1a1aa', lineHeight: '1.55', margin: 0 }}>
              Test 1ntegr on the street you already know best. It shows you live cash moving on the
              ground, how many buyers are active right now, what transactions are actually clearing for, and
              whether demand is ramping, peaking, or draining.
            </p>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
              gap: '14px',
            }}
          >
            {[
              {
                num: '01',
                title: 'Live Cash Velocity',
                desc: 'See how money is moving through a corridor right now—hourly inflow, daily trading volume, and cash-vs-digital settlement split.',
                metric: 'HOURLY + DAILY CLEARING',
              },
              {
                num: '02',
                title: 'Live Visitors & Active Buyers',
                desc: 'Separate passersby from actual buying cohorts—grounded in observed crowd occupancy, dwell duration, and conversion physics.',
                metric: 'ACTIVE COHORT TELEMETRY',
              },
              {
                num: '03',
                title: 'Real Street Clearing Prices',
                desc: 'Cut through outdated articles and inflated online listings with live localized ticket prices and a verified Reality Delta.',
                metric: 'LIVE ORDER-BOOK MATRIX',
              },
              {
                num: '04',
                title: 'Trading Window & Surge Timing',
                desc: 'Know immediately whether a corridor is pre-open, ramping, peaking, or closed—and forecast the next 24h and 7-day curve.',
                metric: 'CLOCK-PHASE VERIFIED',
              },
            ].map((item) => (
              <div key={item.num} className="architect-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                  <span style={{ fontFamily: mono, fontSize: '9.5px', color: '#71717a' }}>{item.num}</span>
                  <span
                    style={{
                      fontFamily: mono,
                      fontSize: '8.5px',
                      color: '#10b981',
                      letterSpacing: '0.06em',
                    }}
                  >
                    {item.metric}
                  </span>
                </div>
                <h3 style={{ fontSize: '14.5px', fontWeight: '650', color: '#fff', margin: '0 0 6px 0', letterSpacing: '-0.02em' }}>
                  {item.title}
                </h3>
                <p style={{ fontSize: '12px', color: '#a1a1aa', lineHeight: '1.52', margin: 0 }}>{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* --- SECTION 3: "How does 1ntegr know without standing there?" --- */}
      <section
        id="sensors"
        style={{
          position: 'relative',
          zIndex: 1,
          background: '#000000',
          borderTop: '1px solid rgba(255,255,255,0.08)',
          padding: '56px 5vw',
        }}
      >
        <div style={{ maxWidth: '1080px', margin: '0 auto' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-end',
              flexWrap: 'wrap',
              gap: '18px',
              marginBottom: '28px',
            }}
          >
            <div style={{ maxWidth: '470px' }}>
              <div style={{ fontFamily: mono, fontSize: '9.5px', color: '#10b981', letterSpacing: '0.1em', marginBottom: '9px' }}>
                ■ MULTI-SENSOR ARCHITECTURE [02]
              </div>
              <h2
                style={{
                  fontSize: 'clamp(22px, 2.2vw, 28px)',
                  fontWeight: '700',
                  letterSpacing: '-0.03em',
                  lineHeight: '1.15',
                  margin: 0,
                }}
              >
                How does 1ntegr know without even standing there?
              </h2>
            </div>
            <p style={{ fontSize: '12.5px', color: '#a1a1aa', maxWidth: '360px', lineHeight: '1.52', margin: 0 }}>
              Every figure is triangulated live across independent physical, commercial, and spatial signal
              layers—never guessed from static training data.
            </p>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: '16px',
            }}
          >
            {SENSOR_COLUMNS.map((col) => {
              const IconComp = col.icon;
              return (
                <div key={col.index} className="architect-card" style={{ position: 'relative' }}>
                  <CornerReticles color="rgba(255,255,255,0.18)" size={6} />
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                    <div
                      style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '6px',
                        background: '#080b0a',
                        border: '1px solid rgba(255,255,255,0.12)',
                        display: 'flex',
                        justifyContent: 'center',
                        alignItems: 'center',
                        color: '#ffffff',
                      }}
                    >
                      <IconComp size={16} />
                    </div>
                    <span style={{ fontFamily: mono, fontSize: '9.5px', color: '#71717a', letterSpacing: '0.08em' }}>
                      LAYER // {col.index}
                    </span>
                  </div>

                  <h3 style={{ fontSize: '15px', fontWeight: '650', color: '#fff', margin: '0 0 6px 0', letterSpacing: '-0.02em' }}>
                    {col.title}
                  </h3>
                  <p style={{ fontSize: '12px', color: '#a1a1aa', lineHeight: '1.5', margin: '0 0 12px 0' }}>
                    {col.summary}
                  </p>

                  <ul
                    style={{
                      listStyle: 'none',
                      padding: '12px 0 0 0',
                      margin: 0,
                      borderTop: '1px solid rgba(255,255,255,0.07)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '7px',
                    }}
                  >
                    {col.signals.map((sig) => (
                      <li
                        key={sig}
                        style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '8px',
                          fontSize: '11.5px',
                          color: '#d4d4d8',
                          lineHeight: '1.4',
                        }}
                      >
                        <span
                          style={{
                            width: '4px',
                            height: '4px',
                            borderRadius: '1px',
                            background: '#10b981',
                            marginTop: '5px',
                            flexShrink: 0,
                          }}
                        />
                        <span>{sig}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* --- SECTION 4: Inside the Product (Dynamic 6-Card Brief, Reality Delta & Living Citations) --- */}
      <section
        id="product"
        style={{
          position: 'relative',
          zIndex: 1,
          padding: '56px 5vw',
          background: '#030404',
          borderTop: '1px solid rgba(255,255,255,0.08)',
        }}
      >
        <div
          style={{
            maxWidth: '1080px',
            margin: '0 auto',
            display: 'grid',
            gridTemplateColumns: '1fr 1.08fr',
            gap: '34px',
            alignItems: 'center',
          }}
          className="grid-split"
        >
          <div>
            <div style={{ fontFamily: mono, fontSize: '9.5px', color: '#10b981', letterSpacing: '0.1em', marginBottom: '9px' }}>
              ■ GENERATIVE INTELLIGENCE BRIEF [03]
            </div>
            <h2
              style={{
                fontSize: 'clamp(22px, 2.2vw, 28px)',
                fontWeight: '700',
                color: '#fff',
                letterSpacing: '-0.03em',
                margin: '0 0 11px 0',
                lineHeight: '1.15',
              }}
            >
              Six adaptive cards built live for every question.
            </h2>
            <p style={{ fontSize: '13px', color: '#a1a1aa', lineHeight: '1.55', marginBottom: '18px' }}>
              1ntegr never forces every decision into the same static dashboard. Each prompt compiles a dynamic
              6-card executive brief—surfacing Reality Deltas, executable commercial actions, and verifiable
              Living Citations you can drop directly into investor decks or board memos.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '9px', marginBottom: '20px' }}>
              {[
                {
                  icon: IconDeltaVerify,
                  title: 'Reality Delta Engine',
                  text: 'Automatically quantifies how far live street reality diverges from stale baselines.',
                },
                {
                  icon: IconCitationSeal,
                  title: 'SHA-256 Living Citations',
                  text: 'Freeze any scan into an auditable link that compares then vs. live-now on demand.',
                },
              ].map((feat) => {
                const FIcon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    style={{
                      display: 'flex',
                      gap: '11px',
                      alignItems: 'flex-start',
                      padding: '10px 12px',
                      background: '#070908',
                      border: '1px solid rgba(255,255,255,0.08)',
                      borderRadius: '8px',
                    }}
                  >
                    <div style={{ color: '#fff', paddingTop: '1px' }}>
                      <FIcon size={15} />
                    </div>
                    <div>
                      <div style={{ fontSize: '12.5px', fontWeight: '650', color: '#fff', marginBottom: '2px' }}>
                        {feat.title}
                      </div>
                      <div style={{ fontSize: '11.5px', color: '#a1a1aa', lineHeight: '1.45' }}>{feat.text}</div>
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              onClick={() => enterPlatform('signup')}
              style={{
                background: '#fff',
                color: '#000',
                border: 'none',
                padding: '8px 16px',
                borderRadius: '100px',
                fontSize: '12px',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
              }}
              className="btn-scale"
            >
              Open Live Workspace <ArrowRight size={13} />
            </button>
          </div>

          {/* Sleek Monochrome + Emerald Preview of 1ntegr's 6-Card Brief */}
          <div
            style={{
              position: 'relative',
              background: '#050706',
              borderRadius: '11px',
              border: '1px solid rgba(255,255,255,0.12)',
              padding: '16px',
              boxShadow: '0 24px 64px rgba(0,0,0,0.85)',
            }}
          >
            <CornerReticles color="rgba(16, 185, 129, 0.55)" size={8} />

            {/* Preview Header */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingBottom: '10px',
                marginBottom: '11px',
                borderBottom: '1px solid rgba(255,255,255,0.08)',
              }}
            >
              <div>
                <div style={{ fontFamily: mono, fontSize: '8.5px', color: '#71717a', letterSpacing: '0.08em' }}>
                  CORE_CASH_VELOCITY_BRIEF // H3: 893983B489B
                </div>
                <div style={{ fontSize: '13px', fontWeight: '650', color: '#fff', marginTop: '2px' }}>
                  Active Corridor Telemetry
                </div>
              </div>
              <span
                style={{
                  fontFamily: mono,
                  fontSize: '8.5px',
                  color: '#10b981',
                  background: 'rgba(2, 44, 22, 0.75)',
                  border: '1px solid rgba(16, 185, 129, 0.4)',
                  padding: '3px 7px',
                  borderRadius: '4px',
                }}
              >
                PEAK_TRADING
              </span>
            </div>

            {/* Reality Delta Alert Strip */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '7px 10px',
                borderRadius: '6px',
                background: 'rgba(2, 44, 22, 0.35)',
                border: '1px solid rgba(16, 185, 129, 0.28)',
                marginBottom: '10px',
              }}
            >
              <span style={{ fontFamily: mono, fontSize: '9.5px', color: '#a7f3d0' }}>
                REALITY DELTA // STREET VS. BASELINE
              </span>
              <span style={{ fontFamily: mono, fontSize: '10.5px', fontWeight: '700', color: '#10b981' }}>
                +38.4% VERIFIED
              </span>
            </div>

            {/* 4 Mini Cards Representing the Dynamic 6-Card Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '9px', marginBottom: '10px' }}>
              {[
                { k: 'HOURLY CASH VELOCITY', v: '$184.2K', sub: 'Daily: $2.02M' },
                { k: 'LIVE ACTIVE BUYERS', v: '1,420', sub: 'Dwell: 34m · 41% conv' },
                { k: 'CLEARING BASKET', v: '$42.80', sub: '75% live price lock' },
                { k: 'SETTLEMENT SPLIT', v: '62 / 38', sub: 'Cash vs. Digital rails' },
              ].map((cell) => (
                <div
                  key={cell.k}
                  style={{
                    background: '#090b0a',
                    border: '1px solid rgba(255,255,255,0.07)',
                    borderRadius: '7px',
                    padding: '9px 11px',
                  }}
                >
                  <div style={{ fontFamily: mono, fontSize: '8px', color: '#71717a', letterSpacing: '0.06em' }}>
                    {cell.k}
                  </div>
                  <div style={{ fontFamily: mono, fontSize: '15px', fontWeight: '700', color: '#fff', margin: '3px 0 2px' }}>
                    {cell.v}
                  </div>
                  <div style={{ fontSize: '10.5px', color: '#a1a1aa' }}>{cell.sub}</div>
                </div>
              ))}
            </div>

            {/* Living Citation Footer Strip */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingTop: '9px',
                borderTop: '1px solid rgba(255,255,255,0.07)',
                fontFamily: mono,
                fontSize: '9px',
                color: '#71717a',
              }}
            >
              <span>LIVING CITATION // SHA-256 VERIFIED</span>
              <span style={{ color: '#d4d4d8' }}>1ntegr.app/ref/9a4c</span>
            </div>
          </div>
        </div>
      </section>

      {/* --- SECTION 5: Developer API & Living Citations Endpoint --- */}
      <section
        id="docs"
        style={{
          position: 'relative',
          zIndex: 1,
          background: '#000000',
          borderTop: '1px solid rgba(255,255,255,0.08)',
          padding: '56px 5vw',
        }}
      >
        <div style={{ maxWidth: '780px', margin: '0 auto', textAlign: 'center' }}>
          <div style={{ fontFamily: mono, fontSize: '9.5px', color: '#10b981', letterSpacing: '0.1em', marginBottom: '9px' }}>
            ■ DEVELOPER INFRASTRUCTURE [04]
          </div>
          <h2 style={{ fontSize: 'clamp(22px, 2.2vw, 28px)', fontWeight: '700', color: '#fff', letterSpacing: '-0.03em', margin: '0 0 10px 0' }}>
            Pipe ground truth directly into your stack.
          </h2>
          <p style={{ fontSize: '13px', color: '#a1a1aa', lineHeight: '1.55', maxWidth: '500px', margin: '0 auto 24px auto' }}>
            Query live corridor cashflow, subscribe to WebSocket telemetry streams, or mint verifiable Living
            Citations through one clean REST contract.
          </p>

          <div
            style={{
              position: 'relative',
              background: '#060807',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: '9px',
              padding: '18px 20px',
              fontFamily: mono,
              fontSize: '11.5px',
              lineHeight: '1.7',
              textAlign: 'left',
              maxWidth: '560px',
              margin: '0 auto',
            }}
          >
            <CornerReticles color="rgba(16, 185, 129, 0.45)" size={6} />
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px', fontSize: '9.5px', color: '#71717a' }}>
              <span>POST /api/v1/intelligence/scan</span>
              <span style={{ color: '#10b981' }}>200 TARGET_LOCKED</span>
            </div>
            <div style={{ color: '#71717a' }}>// Query live physical reality for any street or product</div>
            <div style={{ color: '#e4e4e7' }}>
              <span style={{ color: '#10b981' }}>const</span> brief = <span style={{ color: '#10b981' }}>await</span> integr.scan({'{'}
            </div>
            <div style={{ color: '#d4d4d8', paddingLeft: '16px' }}>
              prompt: <span style={{ color: '#ffffff' }}>&quot;Live cash velocity on Nørrebrogade, Copenhagen&quot;</span>
            </div>
            <div style={{ color: '#e4e4e7' }}>{'});'}</div>
            <div style={{ color: '#71717a', marginTop: '5px' }}>// Returns 6 adaptive cards, Reality Delta &amp; Living Citation hash</div>
            <div style={{ color: '#e4e4e7' }}>
              console.log(brief.dynamic_cards, brief.reality_delta);
            </div>
          </div>
        </div>
      </section>

      {/* --- SECTION 6: FAQ --- */}
      <section
        id="support"
        style={{
          position: 'relative',
          zIndex: 1,
          padding: '56px 5vw',
          background: '#030404',
          borderTop: '1px solid rgba(255,255,255,0.08)',
        }}
      >
        <div style={{ maxWidth: '680px', margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: '28px' }}>
            <div style={{ fontFamily: mono, fontSize: '9.5px', color: '#10b981', letterSpacing: '0.1em', marginBottom: '8px' }}>
              ■ SUPPORT &amp; CLARITY [05]
            </div>
            <h2 style={{ fontSize: 'clamp(22px, 2.2vw, 27px)', fontWeight: '700', color: '#fff', letterSpacing: '-0.03em', margin: '0 0 6px 0' }}>
              Frequently Asked Questions
            </h2>
            <p style={{ fontSize: '12.5px', color: '#a1a1aa', margin: 0 }}>
              Straight answers on how 1ntegr captures and verifies physical reality.
            </p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
            {FAQS.map((faq, i) => (
              <div
                key={faq.q}
                onClick={() => setOpenFaq(openFaq === i ? null : i)}
                style={{
                  background: '#070908',
                  border: openFaq === i ? '1px solid rgba(16, 185, 129, 0.35)' : '1px solid rgba(255,255,255,0.08)',
                  borderRadius: '8px',
                  padding: '13px 16px',
                  cursor: 'pointer',
                  transition: 'all 0.25s ease',
                }}
                className="faq-block"
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
                  <h3 style={{ fontSize: '13px', fontWeight: '600', color: '#fff', margin: 0 }}>{faq.q}</h3>
                  <ChevronDown
                    size={15}
                    color={openFaq === i ? '#10b981' : '#71717a'}
                    style={{
                      flexShrink: 0,
                      transform: openFaq === i ? 'rotate(180deg)' : 'rotate(0deg)',
                      transition: 'transform 0.25s ease',
                    }}
                  />
                </div>
                {openFaq === i && (
                  <div
                    style={{
                      marginTop: '9px',
                      paddingTop: '9px',
                      borderTop: '1px solid rgba(255,255,255,0.06)',
                      fontSize: '12px',
                      color: '#a1a1aa',
                      lineHeight: '1.58',
                    }}
                  >
                    {faq.a}
                  </div>
                )}
              </div>
            ))}
          </div>
          <p style={{ textAlign: 'center', fontSize: '12px', color: '#a1a1aa', marginTop: '20px', marginBottom: 0 }}>
            Still have questions? Reach the <span style={{ color: '#fff', fontWeight: '600' }}>1ntegr</span> support team at{' '}
            <a
              href="mailto:support@1ntegr.app"
              style={{ color: '#10b981', textDecoration: 'underline', textUnderlineOffset: '3px' }}
            >
              support@1ntegr.app
            </a>
            .
          </p>
        </div>
      </section>

      {/* --- FOOTER --- */}
      <footer
        style={{
          borderTop: '1px solid rgba(255,255,255,0.08)',
          background: '#000000',
          padding: '40px 5vw',
          position: 'relative',
          zIndex: 1,
        }}
      >
        <div
          style={{
            maxWidth: '1080px',
            margin: '0 auto',
            display: 'flex',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '32px',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '9px', marginBottom: '12px' }}>
              <div
                style={{
                  width: '24px',
                  height: '24px',
                  border: '1px solid rgba(255,255,255,0.22)',
                  borderRadius: '6px',
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'center',
                }}
              >
                <SigmaMark size={13} />
              </div>
              <span style={{ fontSize: '15px', fontWeight: '700', letterSpacing: '-0.03em' }}>1ntegr</span>
            </div>
            <p style={{ fontSize: '12px', color: '#71717a', maxWidth: '270px', lineHeight: '1.55', margin: 0 }}>
              Real-time physical commercial intelligence. Verified cash velocity, live buyers, and Living Citations.
            </p>
            <p style={{ fontSize: '12px', color: '#a1a1aa', marginTop: '14px', marginBottom: 0, lineHeight: '1.55' }}>
              Need help? Reach the <span style={{ color: '#fff', fontWeight: '600' }}>1ntegr</span> support team at{' '}
              <a
                href="mailto:support@1ntegr.app"
                style={{ color: '#10b981', textDecoration: 'underline', textUnderlineOffset: '3px' }}
              >
                support@1ntegr.app
              </a>
              .
            </p>
          </div>

          <div style={{ display: 'flex', gap: '44px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <span style={{ fontFamily: mono, fontSize: '9.5px', color: '#fff', fontWeight: '700', letterSpacing: '0.08em' }}>
                PLATFORM
              </span>
              {['Workspace', 'Living Citations', 'API Keys', 'Status'].map((link) => (
                <button
                  key={link}
                  onClick={() => enterPlatform('signup')}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    textAlign: 'left',
                    fontSize: '12px',
                    color: '#a1a1aa',
                    cursor: 'pointer',
                  }}
                  className="nav-link-hover"
                >
                  {link}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <span style={{ fontFamily: mono, fontSize: '9.5px', color: '#fff', fontWeight: '700', letterSpacing: '0.08em' }}>
                RESOURCES
              </span>
              {[
                { label: 'Live Demo', href: '/demo' },
                { label: 'Pricing', href: '/pricing' },
                { label: 'Methodology', href: '/methodology' },
                { label: 'Placer.ai Alternative', href: '/alternatives/placer-ai' },
                { label: 'How It Works', href: '#sensors' },
                { label: 'API Reference', href: '#docs' },
                { label: 'FAQ', href: '#support' },
              ].map((link) => (
                <a
                  key={link.label}
                  href={link.href}
                  style={{ fontSize: '12px', color: '#a1a1aa', textDecoration: 'none' }}
                  className="nav-link-hover"
                >
                  {link.label}
                </a>
              ))}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <span style={{ fontFamily: mono, fontSize: '9.5px', color: '#fff', fontWeight: '700', letterSpacing: '0.08em' }}>
                LEGAL
              </span>
              <a
                href="/privacy"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('privacy');
                }}
                style={{ fontSize: '12px', color: '#a1a1aa', textDecoration: 'none' }}
                className="nav-link-hover"
              >
                Privacy Policy
              </a>
              <a
                href="/terms"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('terms');
                }}
                style={{ fontSize: '12px', color: '#a1a1aa', textDecoration: 'none' }}
                className="nav-link-hover"
              >
                Terms of Service
              </a>
            </div>
          </div>
        </div>
        <FeaturedBadges />
      </footer>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;700&display=swap');

        @keyframes pulseSlow {
          0% { opacity: 0.55; transform: scale(0.96); }
          100% { opacity: 0.95; transform: scale(1.04); }
        }
        @keyframes fadeInUp {
          from { opacity: 0; transform: translateY(16px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .sigma-scroll {
          color-scheme: dark;
        }
        .sigma-scroll::-webkit-scrollbar {
          width: 5px;
          height: 5px;
        }
        .sigma-scroll::-webkit-scrollbar-track {
          background: #000000;
        }
        .sigma-scroll::-webkit-scrollbar-button {
          display: none;
          width: 0;
          height: 0;
        }
        .sigma-scroll::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.14);
          border-radius: 999px;
        }
        .sigma-scroll::-webkit-scrollbar-thumb:hover {
          background: rgba(255, 255, 255, 0.34);
        }
        .sigma-scroll::-webkit-scrollbar-thumb:active {
          background: rgba(16, 185, 129, 0.65);
        }
        .sigma-scroll::-webkit-scrollbar-corner {
          background: transparent;
        }
        @supports not selector(::-webkit-scrollbar) {
          .sigma-scroll {
            scrollbar-width: thin;
            scrollbar-color: rgba(255, 255, 255, 0.16) #000000;
          }
        }

        .nav-link-hover:hover { color: #ffffff !important; }
        .btn-scale:hover { transform: translateY(-1px); }

        .architect-card {
          padding: 18px 20px;
          border-radius: 9px;
          background: #060807;
          border: 1px solid rgba(255,255,255,0.08);
          transition: border-color 0.25s ease, transform 0.25s ease;
        }
        .architect-card:hover {
          border-color: rgba(16, 185, 129, 0.35);
          transform: translateY(-3px);
        }

        .faq-block:hover { border-color: rgba(255,255,255,0.18) !important; }
        .mobile-nav-toggle { display: none; }

        @media (max-width: 900px) {
          .grid-split { grid-template-columns: 1fr !important; }
          .desktop-nav { display: none !important; }
          .mobile-nav-toggle { display: inline-flex !important; }
        }
        @media (max-width: 768px) {
          .sigma-scroll {
            height: 100dvh !important;
          }
          .website-nav {
            background: rgba(0, 0, 0, 0.88) !important;
            backdrop-filter: blur(18px) !important;
            -webkit-backdrop-filter: blur(18px) !important;
            border-bottom: 1px solid rgba(255, 255, 255, 0.07) !important;
          }
          .website-nav-inner {
            padding: 14px 20px !important;
          }
          .hero-main {
            padding: 90px 20px 48px 20px !important;
          }
          .hero-headline {
            font-size: 27px !important;
            line-height: 1.15 !important;
          }
          .hero-prompt-input {
            font-size: 16px !important;
          }
        }
      `}</style>
    </div>
  );
}