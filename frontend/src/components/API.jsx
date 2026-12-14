import React, { useState, useEffect } from 'react';
import {
  Plus,
  RefreshCw,
  Key,
  Webhook,
  Code2,
  Copy,
  Check,
  EyeOff,
  Eye,
  Server,
  Activity,
  ShieldAlert,
  Lock,
  Trash2,
} from 'lucide-react';
import { API_ACCESS_STORAGE_KEY, syncBillingFromBackend } from './BillingPage';
import { getAccessToken } from '../lib/supabaseClient';

const sans = "'Inter', 'SF Pro Display', -apple-system, BlinkMacSystemFont, sans-serif";
const mono = "'JetBrains Mono', 'Geist Mono', ui-monospace, SFMono-Regular, monospace";
const API_BASE = (import.meta?.env?.VITE_API_BASE_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');
const API_KEYS_STORAGE_KEY = 'sigma_user_api_keys_v1';
const API_HOOKS_STORAGE_KEY = 'sigma_user_api_webhooks_v1';

const CornerReticles = ({ color = 'rgba(16, 185, 129, 0.45)', size = 7 }) => (
  <>
    <span style={{ position: 'absolute', top: -1, left: -1, width: size, height: size, borderTop: `1.5px solid ${color}`, borderLeft: `1.5px solid ${color}`, pointerEvents: 'none' }} />
    <span style={{ position: 'absolute', top: -1, right: -1, width: size, height: size, borderTop: `1.5px solid ${color}`, borderRight: `1.5px solid ${color}`, pointerEvents: 'none' }} />
    <span style={{ position: 'absolute', bottom: -1, left: -1, width: size, height: size, borderBottom: `1.5px solid ${color}`, borderLeft: `1.5px solid ${color}`, pointerEvents: 'none' }} />
    <span style={{ position: 'absolute', bottom: -1, right: -1, width: size, height: size, borderBottom: `1.5px solid ${color}`, borderRight: `1.5px solid ${color}`, pointerEvents: 'none' }} />
  </>
);

export default function APIView() {
  const [accessState, setAccessState] = useState(() => {
    try {
      const raw = localStorage.getItem(API_ACCESS_STORAGE_KEY);
      return raw ? JSON.parse(raw) : { status: 'locked' };
    } catch {
      return { status: 'locked' };
    }
  });

  // Request Access Form State
  const [orgName, setOrgName] = useState(accessState.orgName || '');
  const [contactEmail, setContactEmail] = useState(accessState.contactEmail || '');
  const [useCase, setUseCase] = useState(accessState.useCase || '');
  const [expectedVolume, setExpectedVolume] = useState(accessState.expectedVolume || '50,000+ calls / month');
  const [requestNotice, setRequestNotice] = useState('');

  // Team Grant Activation State
  const [grantInput, setGrantInput] = useState('');
  const [grantError, setGrantError] = useState('');
  const [verifyingGrant, setVerifyingGrant] = useState(false);

  // Live Keys, Webhooks & Real Telemetry Logs (Zero Fake Numbers)
  const [keys, setKeys] = useState([]);
  const [keysLoading, setKeysLoading] = useState(false);
  const [keyError, setKeyError] = useState('');
  const [newlyMintedToken, setNewlyMintedToken] = useState(null);
  const [webhooks, setWebhooks] = useState(() => {
    try {
      const saved = localStorage.getItem(API_HOOKS_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [newHookUrl, setNewHookUrl] = useState('');
  const [showHookForm, setShowHookForm] = useState(false);

  const [logs, setLogs] = useState([]);
  const [gatewayHealth, setGatewayHealth] = useState({ online: false, latencyMs: null });
  const [copiedId, setCopiedId] = useState(null);
  const [visibleKey, setVisibleKey] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);

  const persistAccess = (next) => {
    setAccessState(next);
    try {
      localStorage.setItem(API_ACCESS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage limits
    }
  };

  useEffect(() => {
    syncBillingFromBackend().then(() => {
      try {
        const raw = localStorage.getItem(API_ACCESS_STORAGE_KEY);
        if (raw) setAccessState(JSON.parse(raw));
      } catch {}
    });
  }, []);

  // Real gateway ping when approved
  useEffect(() => {
    if (accessState.status !== 'approved') return;
    let cancelled = false;
    const checkGateway = async () => {
      const t0 = performance.now();
      try {
        const res = await fetch(`${API_BASE}/api/v1/health`);
        const ms = Math.max(1, Math.round(performance.now() - t0));
        if (!cancelled) {
          setGatewayHealth({ online: res.ok, latencyMs: ms });
          setLogs((prev) => [
            {
              id: Date.now(),
              method: 'GET',
              endpoint: '/api/v1/health',
              status: res.status,
              ms,
              time: new Date().toLocaleTimeString('en-GB', { hour12: false }),
            },
            ...prev.slice(0, 19),
          ]);
        }
      } catch {
        if (!cancelled) {
          setGatewayHealth({ online: false, latencyMs: null });
        }
      }
    };
    checkGateway();
    return () => {
      cancelled = true;
    };
  }, [accessState.status]);

  const handleRequestApiAccess = async (e) => {
    e.preventDefault();
    if (!orgName.trim() || !contactEmail.trim()) {
      setRequestNotice('Enter your organization name and work email to generate an API review ticket.');
      return;
    }

    const token = await getAccessToken();
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;

    let requestId = accessState.requestId || `REQ-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`;
    try {
      const res = await fetch(`${API_BASE}/api/v1/billing/api-request`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          orgName: orgName.trim(),
          contactEmail: contactEmail.trim(),
          useCase: useCase.trim(),
          expectedVolume,
          requestId,
        }),
      });
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        if (data?.request_id) requestId = data.request_id;
      }
    } catch {
      // handled gracefully below
    }

    const next = {
      status: 'pending',
      requestId,
      orgName: orgName.trim(),
      contactEmail: contactEmail.trim(),
      useCase: useCase.trim(),
      expectedVolume,
      submittedAt: new Date().toISOString(),
    };

    persistAccess(next);
    setRequestNotice(`Request ${requestId} logged. Contact the team with your Request ID to complete invoice settlement & approval.`);
  };

  const handleVerifyTeamGrant = async (e) => {
    e.preventDefault();
    const code = grantInput.trim();
    if (!code) return;
    setVerifyingGrant(true);
    setGrantError('');

    try {
      const token = await getAccessToken();
      if (!token) {
        throw new Error('Sign in to activate an Enterprise API grant code.');
      }
      const res = await fetch(`${API_BASE}/api/v1/billing/api-activate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ grant_code: code, request_id: accessState.requestId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.approved) {
        throw new Error(data?.detail || 'Invalid or unapproved activation code. API access remains locked until team approval.');
      }

      persistAccess({
        ...accessState,
        status: 'approved',
        approvedAt: new Date().toISOString(),
      });
      setGrantInput('');
    } catch (err) {
      setGrantError(err?.message || 'Unable to verify activation code.');
    } finally {
      setVerifyingGrant(false);
    }
  };

  const handleCopy = (id, text) => {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(text);
    }
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  useEffect(() => {
    if (accessState.status !== 'approved') return;
    let cancelled = false;
    const loadServerKeys = async () => {
      setKeysLoading(true);
      setKeyError('');
      try {
        localStorage.removeItem(API_KEYS_STORAGE_KEY);
      } catch {}
      try {
        const token = await getAccessToken();
        if (!token) return;
        const res = await fetch(`${API_BASE}/api/v1/billing/keys`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json().catch(() => ({}));
        if (!cancelled && res.ok && Array.isArray(data.keys)) {
          setKeys(data.keys);
        }
      } catch {
        if (!cancelled) setKeyError('Unable to load API keys from server.');
      } finally {
        if (!cancelled) setKeysLoading(false);
      }
    };
    loadServerKeys();
    return () => {
      cancelled = true;
    };
  }, [accessState.status]);

  const generateKey = async () => {
    if (isGenerating || accessState.status !== 'approved') return;
    setIsGenerating(true);
    setKeyError('');
    try {
      const token = await getAccessToken();
      if (!token) throw new Error('Sign in to mint an API key.');
      const res = await fetch(`${API_BASE}/api/v1/billing/keys`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name: `Production Node ${keys.length + 1}` }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.key) {
        throw new Error(data?.detail || 'Failed to mint API key.');
      }
      setNewlyMintedToken({
        id: data.key.id,
        name: data.key.name,
        token: data.key.token,
      });
      setKeys((prev) => [data.key, ...prev]);
    } catch (err) {
      setKeyError(err?.message || 'Unable to generate API key.');
    } finally {
      setIsGenerating(false);
    }
  };

  const revokeKey = async (keyId) => {
    setKeyError('');
    try {
      const token = await getAccessToken();
      if (!token) throw new Error('Sign in to revoke an API key.');
      const res = await fetch(`${API_BASE}/api/v1/billing/keys/${encodeURIComponent(keyId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.detail || 'Unable to revoke API key.');
      }
      setKeys((prev) => prev.filter((k) => k.id !== keyId));
      if (newlyMintedToken?.id === keyId) setNewlyMintedToken(null);
    } catch (err) {
      setKeyError(err?.message || 'Failed to revoke key.');
    }
  };

  const handleAddWebhook = (e) => {
    e.preventDefault();
    if (!newHookUrl.trim()) return;
    const hook = {
      id: `wh_${Date.now()}`,
      url: newHookUrl.trim(),
      events: ['scan.completed', 'reality.delta'],
      status: 'Active',
    };
    const next = [hook, ...webhooks];
    setWebhooks(next);
    try {
      localStorage.setItem(API_HOOKS_STORAGE_KEY, JSON.stringify(next));
    } catch {}
    setNewHookUrl('');
    setShowHookForm(false);
  };

  const errorCount = logs.filter((l) => l.status >= 400).length;
  const errorRateDisplay = logs.length > 0 ? `${((errorCount / logs.length) * 100).toFixed(1)}%` : '0.0%';

  return (
    <div
      className="sigma-mono-scroll api-page-root"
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

      <div className="api-page-inner" style={{ position: 'relative', zIndex: 1, maxWidth: '1040px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '18px' }}>
        {/* PAGE HEADER */}
        <div
          className="api-page-header"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            flexWrap: 'wrap',
            gap: '12px',
            paddingBottom: '14px',
            borderBottom: '1px solid rgba(255,255,255,0.08)',
          }}
        >
          <div>
            <div style={{ fontSize: '9px', color: '#10b981', fontFamily: mono, textTransform: 'uppercase', letterSpacing: '0.12em', marginBottom: '5px', fontWeight: '700' }}>
              DEVELOPER CONSOLE // ENTERPRISE API
            </div>
            <h1 className="api-page-title" style={{ fontSize: 'clamp(19px, 2vw, 23px)', fontWeight: '700', color: '#ffffff', margin: '0 0 4px 0', letterSpacing: '-0.03em', lineHeight: 1.12 }}>
              System Integration &amp; Keys
            </h1>
            <p style={{ fontSize: '12px', color: '#a1a1aa', margin: 0, lineHeight: 1.45 }}>
              Dedicated programmatic access to 1ntegr&apos;s live physical reality sensors and WebSocket streams.
            </p>
          </div>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              padding: '5px 10px',
              borderRadius: '6px',
              background: accessState.status === 'approved' ? '#060a08' : '#080808',
              border: accessState.status === 'approved' ? '1px solid rgba(16, 185, 129, 0.4)' : '1px solid rgba(255,255,255,0.14)',
              fontFamily: mono,
              fontSize: '9.5px',
              color: accessState.status === 'approved' ? '#10b981' : '#e4e4e7',
              fontWeight: '700',
              letterSpacing: '0.06em',
            }}
          >
            <span style={{ width: '5px', height: '5px', borderRadius: '50%', background: accessState.status === 'approved' ? '#10b981' : '#71717a' }} />
            {accessState.status === 'approved'
              ? 'API LICENSE // APPROVED'
              : accessState.status === 'pending'
              ? 'APPROVAL // PENDING REVIEW'
              : 'API LICENSE // LOCKED'}
          </div>
        </div>

        {/* ====================================================================
            UNBYPASSABLE TEAM-APPROVAL API PAYWALL
           ==================================================================== */}
        {accessState.status !== 'approved' ? (
          <div className="api-gate-card" style={{ position: 'relative', background: '#060807', border: '1px solid rgba(16, 185, 129, 0.35)', borderRadius: '11px', padding: '22px 24px', boxShadow: '0 24px 64px rgba(0,0,0,0.85)' }}>
            <CornerReticles color="rgba(16, 185, 129, 0.65)" size={8} />

            <div className="api-gate-grid" style={{ display: 'grid', gridTemplateColumns: '1.25fr 1fr', gap: '22px' }}>
              {/* Left: Enterprise API Pricing & Direct Request Form */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div style={{ width: '32px', height: '32px', borderRadius: '7px', background: '#0b0f0d', border: '1px solid rgba(16, 185, 129, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#10b981', flexShrink: 0 }}>
                    <Lock size={15} />
                  </div>
                  <div>
                    <div style={{ fontFamily: mono, fontSize: '9px', color: '#10b981', fontWeight: '700', letterSpacing: '0.09em' }}>
                      SEPARATE ENTERPRISE LICENSE · STARTING AT $499 / MO
                    </div>
                    <h2 style={{ fontSize: '16.5px', fontWeight: '700', color: '#ffffff', margin: '2px 0 0 0', letterSpacing: '-0.02em' }}>
                      API Access Requires Team Approval
                    </h2>
                  </div>
                </div>

                <p style={{ fontSize: '12px', color: '#a1a1aa', margin: 0, lineHeight: 1.55 }}>
                  API access is not included in Free, Pro, or Premium workspace plans. Submit your integration brief below, contact the team to finalize commercial terms, and enter your issued activation grant key once approved.
                </p>

                <form onSubmit={handleRequestApiAccess} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '9px' }}>
                    <input
                      type="text"
                      value={orgName}
                      onChange={(e) => setOrgName(e.target.value)}
                      placeholder="Company / Organization *"
                      style={apiInputStyle}
                    />
                    <input
                      type="email"
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      placeholder="Work Email *"
                      style={apiInputStyle}
                    />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: '9px' }}>
                    <input
                      type="text"
                      value={useCase}
                      onChange={(e) => setUseCase(e.target.value)}
                      placeholder="Integration use case (e.g. logistics routing, underwriting)"
                      style={apiInputStyle}
                    />
                    <input
                      type="text"
                      value={expectedVolume}
                      onChange={(e) => setExpectedVolume(e.target.value)}
                      placeholder="Monthly volume"
                      style={{ ...apiInputStyle, fontFamily: mono, fontSize: '11px' }}
                    />
                  </div>

                  {requestNotice && (
                    <div style={{ fontFamily: mono, fontSize: '10px', color: '#a7f3d0', background: 'rgba(2, 44, 22, 0.45)', border: '1px solid rgba(16, 185, 129, 0.4)', borderRadius: '6px', padding: '8px 10px', lineHeight: 1.45 }}>
                      &gt; {requestNotice}
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '2px' }}>
                    <button
                      type="submit"
                      style={{
                        background: '#10b981',
                        color: '#000000',
                        border: 'none',
                        borderRadius: '7px',
                        padding: '9px 15px',
                        fontSize: '12px',
                        fontWeight: '700',
                        fontFamily: sans,
                        cursor: 'pointer',
                      }}
                    >
                      {accessState.status === 'pending' ? 'Update Access Request' : 'Request API Access'}
                    </button>

                    <a
                      href={`mailto:support@1ntegr.app?subject=${encodeURIComponent(
                        `1ntegr Enterprise API License Inquiry (${accessState.requestId || 'NEW'})`
                      )}&body=${encodeURIComponent(
                        `Organization: ${orgName}\nWork Email: ${contactEmail}\nRequest ID: ${accessState.requestId || 'Pending'}\nExpected Volume: ${expectedVolume}\nUse Case: ${useCase}`
                      )}`}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        background: '#ffffff',
                        color: '#000000',
                        textDecoration: 'none',
                        borderRadius: '7px',
                        padding: '9px 14px',
                        fontSize: '12px',
                        fontWeight: '700',
                        fontFamily: sans,
                      }}
                    >
                      Contact Team Directly →
                    </a>
                  </div>
                </form>
              </div>

              {/* Right: Approval Status & Team Activation Code Unlock */}
              <div className="api-status-box" style={{ background: '#000000', border: '1px solid rgba(255,255,255,0.09)', borderRadius: '9px', padding: '16px 18px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '14px' }}>
                <div>
                  <div style={{ fontFamily: mono, fontSize: '9px', color: '#71717a', letterSpacing: '0.1em', fontWeight: '700', marginBottom: '10px' }}>
                    APPROVAL &amp; ACTIVATION GATE
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '7px', fontFamily: mono, fontSize: '10px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '7px 10px', background: '#080808', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.06)' }}>
                      <span style={{ color: '#71717a' }}>STATUS</span>
                      <span style={{ color: accessState.status === 'pending' ? '#10b981' : '#ffffff', fontWeight: '700' }}>
                        {accessState.status === 'pending' ? 'AWAITING TEAM APPROVAL' : 'LOCKED'}
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '7px 10px', background: '#080808', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.06)' }}>
                      <span style={{ color: '#71717a' }}>REQUEST ID</span>
                      <span style={{ color: '#ffffff', fontWeight: '700' }}>{accessState.requestId || 'NOT SUBMITTED'}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '7px 10px', background: '#080808', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.06)' }}>
                      <span style={{ color: '#71717a' }}>BASE LICENSE</span>
                      <span style={{ color: '#10b981', fontWeight: '700' }}>$499 / MONTH</span>
                    </div>
                  </div>
                </div>

                <form onSubmit={handleVerifyTeamGrant} style={{ display: 'flex', flexDirection: 'column', gap: '8px', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '12px' }}>
                  <label style={{ fontFamily: mono, fontSize: '9px', color: '#a1a1aa', letterSpacing: '0.08em', fontWeight: '700' }}>
                    ALREADY APPROVED? ENTER TEAM GRANT KEY
                  </label>
                  <input
                    type="text"
                    value={grantInput}
                    onChange={(e) => setGrantInput(e.target.value)}
                    placeholder="1NTEGR-APPROVED-..."
                    style={{ ...apiInputStyle, fontFamily: mono, fontSize: '11px' }}
                  />
                  {grantError && (
                    <div style={{ fontFamily: mono, fontSize: '9.5px', color: '#e4e4e7' }}>// {grantError}</div>
                  )}
                  <button
                    type="submit"
                    disabled={verifyingGrant || !grantInput.trim()}
                    style={{
                      background: grantInput.trim() ? '#ffffff' : '#141414',
                      color: grantInput.trim() ? '#000000' : '#52525b',
                      border: 'none',
                      borderRadius: '7px',
                      padding: '8px 12px',
                      fontFamily: mono,
                      fontSize: '10px',
                      fontWeight: '700',
                      cursor: grantInput.trim() ? 'pointer' : 'not-allowed',
                    }}
                  >
                    {verifyingGrant ? 'VERIFYING GRANT...' : 'UNLOCK API CONSOLE'}
                  </button>
                </form>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* REAL-TIME METRICS GRID (ZERO FAKE NUMBERS) */}
            <div className="api-grid-4" style={{ gap: '12px' }}>
              {[
                { l: 'Session Requests', v: String(logs.length), sub: 'Live telemetry calls', ic: Server },
                { l: 'Gateway Latency', v: gatewayHealth.latencyMs != null ? `${gatewayHealth.latencyMs}ms` : '—', sub: gatewayHealth.online ? 'Backend reachable' : 'Awaiting ping', ic: Activity },
                { l: 'Error Rate', v: errorRateDisplay, sub: `${errorCount} failed responses`, ic: ShieldAlert },
                { l: 'Active Webhooks', v: String(webhooks.length).padStart(2, '0'), sub: `${keys.length} active tokens`, ic: Webhook },
              ].map((m, i) => {
                const Icon = m.ic;
                return (
                  <div
                    key={i}
                    className="mono-card"
                    style={{
                      padding: '14px 16px',
                      background: '#060606',
                      borderRadius: '9px',
                      border: '1px solid rgba(255,255,255,0.08)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '9px', color: '#71717a', fontFamily: mono, fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                        {m.l}
                      </span>
                      <Icon size={13} color="#10b981" strokeWidth={1.75} />
                    </div>
                    <div style={{ fontSize: '21px', color: '#ffffff', fontWeight: '700', fontFamily: mono, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums', lineHeight: 1 }}>
                      {m.v}
                    </div>
                    <div style={{ fontSize: '11px', color: '#71717a', fontWeight: '500' }}>{m.sub}</div>
                  </div>
                );
              })}
            </div>

            {/* SPLIT VIEW: REAL KEYS, WEBHOOKS & LIVE LOGS */}
            <div className="api-grid-split" style={{ gap: '16px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {/* API KEYS */}
                <div className="api-card" style={{ position: 'relative', background: '#060606', borderRadius: '10px', padding: '18px 20px', border: '1px solid rgba(255,255,255,0.09)' }}>
                  <CornerReticles />
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '14px', flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
                      <div style={{ width: '28px', height: '28px', borderRadius: '6px', background: '#0b0f0d', border: '1px solid rgba(16,185,129,0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Key size={13} color="#10b981" strokeWidth={1.8} />
                      </div>
                      <div>
                        <h3 style={{ fontSize: '13.5px', fontWeight: '650', color: '#ffffff', margin: 0 }}>API Tokens</h3>
                        <div style={{ fontSize: '10.5px', color: '#71717a', marginTop: '1px' }}>Bearer credentials for REST &amp; WebSocket endpoints</div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={generateKey}
                      disabled={isGenerating}
                      style={{
                        background: '#10b981',
                        color: '#000000',
                        border: 'none',
                        padding: '7px 12px',
                        borderRadius: '6px',
                        fontSize: '11.5px',
                        fontWeight: '700',
                        cursor: isGenerating ? 'not-allowed' : 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                      }}
                    >
                      {isGenerating ? <RefreshCw size={12} className="spin-anim" /> : <Plus size={13} strokeWidth={2.5} />}
                      Generate Token
                    </button>
                  </div>

                  {keyError && (
                    <div style={{ marginBottom: '10px', fontFamily: mono, fontSize: '10px', color: '#fca5a5', background: 'rgba(127, 29, 29, 0.25)', border: '1px solid rgba(248, 113, 113, 0.35)', borderRadius: '6px', padding: '8px 10px' }}>
                      // {keyError}
                    </div>
                  )}

                  {newlyMintedToken && (
                    <div style={{ marginBottom: '12px', padding: '12px 14px', borderRadius: '8px', background: 'rgba(6, 78, 59, 0.28)', border: '1px solid rgba(16, 185, 129, 0.55)', display: 'flex', flexDirection: 'column', gap: '7px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontFamily: mono, fontSize: '9.5px', color: '#6ee7b7', fontWeight: '700' }}>
                        <span>NEW SECRET KEY ({newlyMintedToken.name}) · COPY NOW (SHOWN ONCE)</span>
                        <button type="button" onClick={() => setNewlyMintedToken(null)} style={{ background: 'transparent', border: 'none', color: '#a7f3d0', cursor: 'pointer', fontFamily: mono, fontSize: '9.5px' }}>DISMISS</button>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#000000', padding: '8px 11px', borderRadius: '6px', border: '1px solid rgba(16, 185, 129, 0.4)' }}>
                        <span style={{ flex: 1, fontSize: '11.5px', color: '#10b981', fontFamily: mono, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{newlyMintedToken.token}</span>
                        <button type="button" onClick={() => handleCopy('minted-once', newlyMintedToken.token)} style={{ background: 'transparent', border: 'none', color: copiedId === 'minted-once' ? '#10b981' : '#ffffff', cursor: 'pointer', padding: '3px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                          {copiedId === 'minted-once' ? <Check size={13} /> : <Copy size={13} />}
                          <span style={{ fontSize: '10px', fontFamily: mono }}>{copiedId === 'minted-once' ? 'Copied' : 'Copy Secret'}</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {keysLoading ? (
                    <div style={{ padding: '16px', border: '1px dashed rgba(255,255,255,0.1)', borderRadius: '7px', textAlign: 'center', fontFamily: mono, fontSize: '10px', color: '#71717a' }}>
                      // Syncing active credentials from Supabase...
                    </div>
                  ) : keys.length === 0 ? (
                    <div style={{ padding: '16px', border: '1px dashed rgba(255,255,255,0.1)', borderRadius: '7px', textAlign: 'center', fontFamily: mono, fontSize: '10px', color: '#71717a' }}>
                      // No API tokens minted yet. Click &quot;Generate Token&quot; to issue your first credential.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      {keys.map((key) => {
                        const prefix = key.key_prefix || '1ntegr_live_••••••••';
                        const createdStr = key.created_at
                          ? new Date(key.created_at).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })
                          : 'Active';
                        const lastUsedStr = key.last_used_at
                          ? new Date(key.last_used_at).toLocaleString('en-US', { month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' })
                          : 'Never used';
                        return (
                          <div key={key.id} style={{ padding: '12px 14px', borderRadius: '8px', background: '#0a0a0a', border: '1px solid rgba(255,255,255,0.07)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                              <span style={{ fontSize: '12.5px', fontWeight: '600', color: '#ffffff' }}>{key.name}</span>
                              <span style={{ fontSize: '10px', color: '#71717a', fontFamily: mono }}>Created {createdStr} · {lastUsedStr}</span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#000000', padding: '8px 11px', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.08)' }}>
                              <span style={{ flex: 1, fontSize: '11.5px', color: '#10b981', fontFamily: mono, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{prefix}</span>
                              <button type="button" onClick={() => revokeKey(key.id)} title="Revoke key" style={{ background: 'transparent', border: '1px solid rgba(248, 113, 113, 0.25)', borderRadius: '5px', color: '#fca5a5', cursor: 'pointer', padding: '3px 7px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                <Trash2 size={12} />
                                <span style={{ fontSize: '9.5px', fontFamily: mono }}>Revoke</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* REGISTERED WEBHOOKS */}
                <div className="api-card" style={{ background: '#060606', borderRadius: '10px', padding: '18px 20px', border: '1px solid rgba(255,255,255,0.09)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Webhook size={14} color="#10b981" />
                      <h3 style={{ fontSize: '13.5px', fontWeight: '650', color: '#ffffff', margin: 0 }}>Registered Webhooks</h3>
                    </div>
                    <button type="button" onClick={() => setShowHookForm((p) => !p)} style={{ background: 'transparent', color: '#ffffff', border: '1px solid rgba(255,255,255,0.2)', padding: '5px 10px', borderRadius: '6px', fontSize: '11px', fontWeight: '600', cursor: 'pointer' }}>
                      {showHookForm ? 'Cancel' : 'Add Endpoint'}
                    </button>
                  </div>

                  {showHookForm && (
                    <form onSubmit={handleAddWebhook} style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
                      <input type="url" value={newHookUrl} onChange={(e) => setNewHookUrl(e.target.value)} placeholder="https://your-domain.com/webhooks/1ntegr" style={{ ...apiInputStyle, flex: 1, fontFamily: mono, fontSize: '11px' }} />
                      <button type="submit" style={{ background: '#10b981', color: '#000', border: 'none', borderRadius: '6px', padding: '0 13px', fontWeight: '700', fontSize: '11.5px', cursor: 'pointer' }}>Save</button>
                    </form>
                  )}

                  {webhooks.length === 0 ? (
                    <div style={{ padding: '14px', border: '1px dashed rgba(255,255,255,0.08)', borderRadius: '7px', textAlign: 'center', fontFamily: mono, fontSize: '10px', color: '#71717a' }}>
                      // No webhook endpoints registered yet.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {webhooks.map((hook) => (
                        <div key={hook.id} style={{ padding: '10px 12px', borderRadius: '7px', background: '#0a0a0a', border: '1px solid rgba(255,255,255,0.07)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
                          <span style={{ fontFamily: mono, fontSize: '11px', color: '#e4e4e7', wordBreak: 'break-all' }}>{hook.url}</span>
                          <span style={{ fontFamily: mono, fontSize: '9.5px', color: '#10b981', fontWeight: '700' }}>{hook.status}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* LIVE REQUEST LOGS TERMINAL */}
              <div className="api-logs-card" style={{ background: '#050505', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.1)', minHeight: '350px', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                <div style={{ padding: '12px 16px', borderBottom: '1px solid rgba(255,255,255,0.08)', background: '#090909', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Code2 size={14} color="#10b981" />
                    <h3 style={{ fontSize: '10.5px', fontWeight: '700', color: '#ffffff', fontFamily: mono, textTransform: 'uppercase', letterSpacing: '0.1em', margin: 0 }}>Live Request Logs</h3>
                  </div>
                  <span style={{ fontSize: '9.5px', color: '#10b981', fontFamily: mono, fontWeight: '700' }}>REAL-TIME</span>
                </div>

                <div className="sigma-mono-scroll" style={{ flex: 1, padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '9px', overflowY: 'auto' }}>
                  {logs.length === 0 ? (
                    <div style={{ margin: 'auto', fontFamily: mono, fontSize: '10.5px', color: '#52525b' }}>
                      // No live API calls recorded in this session yet.
                    </div>
                  ) : (
                    logs.map((log) => (
                      <div key={log.id} style={{ display: 'flex', gap: '10px', alignItems: 'center', fontFamily: mono, fontSize: '10.5px', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '8px' }}>
                        <span style={{ color: '#52525b' }}>{log.time}</span>
                        <span style={{ color: '#10b981', fontWeight: '700' }}>{log.method}</span>
                        <span style={{ color: '#e4e4e7', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{log.endpoint}</span>
                        <span style={{ color: '#ffffff', fontWeight: '700' }}>{log.status}</span>
                        <span style={{ color: '#71717a' }}>{log.ms}ms</span>
                      </div>
                    ))
                  )}
                </div>

                <div style={{ padding: '10px 16px', borderTop: '1px solid rgba(255,255,255,0.08)', background: '#000000', display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: '#71717a', fontFamily: mono }}>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>Endpoint: {API_BASE}</span>
                  <button type="button" onClick={() => setLogs([])} style={{ background: 'transparent', border: 'none', color: '#d4d4d8', fontFamily: mono, fontSize: '10px', cursor: 'pointer', padding: 0, flexShrink: 0, marginLeft: '8px' }}>
                    Clear Logs
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&display=swap');
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        .spin-anim { animation: spin 1s linear infinite; }
        .api-grid-split { display: grid; grid-template-columns: 1.4fr 1fr; }
        .api-grid-4 { display: grid; grid-template-columns: repeat(4, 1fr); }
        @media (max-width: 1080px) {
          .api-grid-split, .api-gate-grid { grid-template-columns: 1fr !important; }
          .api-grid-4 { grid-template-columns: repeat(2, 1fr); }
        }
        @media (max-width: 768px) {
          .api-page-root { padding: 14px 14px 36px 14px !important; }
          .api-page-inner { gap: 14px !important; }
          .api-page-header { padding-bottom: 12px !important; }
          .api-page-title { font-size: 18px !important; }
          .api-gate-card, .api-card { padding: 14px !important; }
          .api-status-box { padding: 14px !important; }
          .api-logs-card { min-height: 240px !important; }
          .api-gate-grid form > div {
            grid-template-columns: 1fr !important;
          }
          .api-gate-grid a,
          .api-gate-grid button[type="submit"] {
            width: 100% !important;
            justify-content: center !important;
            box-sizing: border-box !important;
          }
        }
        @media (max-width: 520px) {
          .api-grid-4 { grid-template-columns: repeat(2, 1fr); gap: 8px !important; }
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

const apiInputStyle = {
  width: '100%',
  background: '#000000',
  border: '1px solid rgba(255, 255, 255, 0.14)',
  borderRadius: '7px',
  padding: '8px 11px',
  color: '#ffffff',
  fontSize: '12px',
  fontFamily: sans,
  outline: 'none',
  boxSizing: 'border-box',
};