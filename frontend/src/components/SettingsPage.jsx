import React, { useState, useEffect, useRef, useCallback } from 'react';
import BillingPage, { getBillingState, API_ACCESS_STORAGE_KEY } from './BillingPage';
import { supabase } from '../lib/supabaseClient';

const sans = "'Inter', 'SF Pro Display', -apple-system, BlinkMacSystemFont, sans-serif";
const mono = "'JetBrains Mono', 'Geist Mono', ui-monospace, SFMono-Regular, monospace";

const extractProfileName = (user) => {
  if (!user) return '';
  const meta = user.user_metadata || {};
  const raw =
    meta.full_name ||
    meta.name ||
    meta.workspace_name ||
    meta.given_name ||
    meta.preferred_username ||
    meta.user_name ||
    '';
  const trimmed = String(raw).trim();
  if (trimmed) return trimmed;
  if (user.email) {
    const local = String(user.email).split('@')[0] || '';
    return local ? local.charAt(0).toUpperCase() + local.slice(1) : '';
  }
  return '';
};

const getInitials = (name, email) => {
  const clean = String(name || '').trim();
  if (clean) {
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return clean.slice(0, 2).toUpperCase();
  }
  const em = String(email || '').trim();
  return em ? em.slice(0, 2).toUpperCase() : '1N';
};

/* --- Sleek Architectural SVG Icons --- */
const IconProfile = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="square" strokeLinejoin="miter">
    <circle cx="12" cy="8.5" r="3.5" />
    <path d="M4.5 20C4.5 16.2 7.8 14 12 14C16.2 14 19.5 16.2 19.5 20" />
  </svg>
);

const IconShield = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="square" strokeLinejoin="miter">
    <path d="M12 3L19.5 6.2V12.2C19.5 16.8 16.3 19.9 12 21.5C7.7 19.9 4.5 16.8 4.5 12.2V6.2L12 3Z" />
    <path d="M9.2 12.2L11.2 14.2L15.2 10.2" />
  </svg>
);

const IconBilling = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="square" strokeLinejoin="miter">
    <rect x="3" y="5" width="18" height="14" rx="1.5" />
    <line x1="3" y1="10" x2="21" y2="10" />
    <line x1="7.5" y1="15" x2="12.5" y2="15" stroke="#10b981" />
  </svg>
);

const IconAnalytics = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="square" strokeLinejoin="miter">
    <rect x="3.5" y="4" width="17" height="16" rx="1.5" />
    <path d="M8 15.5V11.5M12 15.5V8.5M16 15.5V12.5" />
  </svg>
);

const IconReturn = ({ size = 12 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square" strokeLinejoin="miter">
    <rect x="3" y="3" width="18" height="18" rx="2" />
    <path d="M15 9V13H9" />
    <polyline points="11.5 10.5 9 13 11.5 15.5" />
  </svg>
);

const CornerReticles = ({ color = 'rgba(16, 185, 129, 0.42)', size = 7 }) => (
  <>
    <span style={{ position: 'absolute', top: -1, left: -1, width: size, height: size, borderTop: `1.5px solid ${color}`, borderLeft: `1.5px solid ${color}`, pointerEvents: 'none' }} />
    <span style={{ position: 'absolute', top: -1, right: -1, width: size, height: size, borderTop: `1.5px solid ${color}`, borderRight: `1.5px solid ${color}`, pointerEvents: 'none' }} />
    <span style={{ position: 'absolute', bottom: -1, left: -1, width: size, height: size, borderBottom: `1.5px solid ${color}`, borderLeft: `1.5px solid ${color}`, pointerEvents: 'none' }} />
    <span style={{ position: 'absolute', bottom: -1, right: -1, width: size, height: size, borderBottom: `1.5px solid ${color}`, borderRight: `1.5px solid ${color}`, pointerEvents: 'none' }} />
  </>
);

export default function AccountSettings({ onReturn, onBack, onNavigate, onNavigateToApi }) {
  const [activeTab, setActiveTab] = useState('Profile');
  const [savedNotice, setSavedNotice] = useState('');
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);
  const [billingSnap, setBillingSnap] = useState(() => getBillingState());
  const [apiSnap, setApiSnap] = useState({ status: 'locked' });

  // Live Authenticated User Profile State
  const [userId, setUserId] = useState(null);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [originalEmail, setOriginalEmail] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const avatarInputRef = useRef(null);

  // Real Supabase TOTP MFA (2FA) State
  const [mfaLoading, setMfaLoading] = useState(false);
  const [verifiedFactor, setVerifiedFactor] = useState(null);
  const [enrollData, setEnrollData] = useState(null); // { factorId, qrCode, secret }
  const [totpCode, setTotpCode] = useState('');
  const [mfaSubmitting, setMfaSubmitting] = useState(false);
  const [mfaError, setMfaError] = useState('');
  const [mfaNotice, setMfaNotice] = useState('');
  const [secretCopied, setSecretCopied] = useState(false);

  const loadMfaStatus = useCallback(async () => {
    if (!supabase?.auth?.mfa) return;
    setMfaLoading(true);
    try {
      const { data, error } = await supabase.auth.mfa.listFactors();
      if (error) throw error;
      const totpFactors = Array.isArray(data?.totp)
        ? data.totp
        : Array.isArray(data?.all)
        ? data.all.filter((f) => f.factor_type === 'totp')
        : [];
      const active = totpFactors.find((f) => f.status === 'verified') || null;
      setVerifiedFactor(active);
    } catch {
      // ignore initial list failure if unauthenticated
    } finally {
      setMfaLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!supabase) return;
    let mounted = true;

    const applyUser = (user) => {
      if (!mounted) return;
      if (!user) {
        setUserId(null);
        setDisplayName('');
        setEmail('');
        setOriginalEmail('');
        setAvatarUrl('');
        setVerifiedFactor(null);
        setEnrollData(null);
        return;
      }
      const nextName = extractProfileName(user);
      const nextEmail = user.email || '';
      const meta = user.user_metadata || {};
      let localAvatar = '';
      try {
        localAvatar = localStorage.getItem(`1ntegr_avatar_${user.id}`) || '';
      } catch {}

      setUserId(user.id);
      setDisplayName(nextName);
      setEmail(nextEmail);
      setOriginalEmail(nextEmail);
      setAvatarUrl(localAvatar || meta.avatar_url || meta.picture || '');
      loadMfaStatus();
    };

    supabase.auth.getSession().then(({ data }) => applyUser(data?.session?.user || null));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      applyUser(session?.user || null);
    });

    return () => {
      mounted = false;
      sub?.subscription?.unsubscribe();
    };
  }, [loadMfaStatus]);

  useEffect(() => {
    setBillingSnap(getBillingState());
    try {
      const raw = localStorage.getItem(API_ACCESS_STORAGE_KEY);
      setApiSnap(raw ? JSON.parse(raw) : { status: 'locked' });
    } catch {
      setApiSnap({ status: 'locked' });
    }
    if (activeTab === 'Account Settings') {
      loadMfaStatus();
    }
  }, [activeTab, loadMfaStatus]);

  const handleStartEnroll2FA = async () => {
    setMfaError('');
    setMfaNotice('');
    if (!supabase?.auth?.mfa) {
      setMfaError('Authentication service is not configured.');
      return;
    }
    setMfaSubmitting(true);
    try {
      // Remove stale unverified TOTP factors so enrollment never collides
      const { data: listed } = await supabase.auth.mfa.listFactors();
      const stale = (listed?.all || []).filter((f) => f.factor_type === 'totp' && f.status !== 'verified');
      for (const f of stale) {
        await supabase.auth.mfa.unenroll({ factorId: f.id }).catch(() => {});
      }

      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        issuer: '1ntegr',
        friendlyName: '1ntegr Authenticator',
      });
      if (error) throw error;

      setEnrollData({
        factorId: data.id,
        qrCode: data.totp?.qr_code || '',
        secret: data.totp?.secret || '',
      });
      setTotpCode('');
    } catch (err) {
      setMfaError(err?.message || 'Unable to start 2FA enrollment.');
    } finally {
      setMfaSubmitting(false);
    }
  };

  const handleVerifyEnroll2FA = async (e) => {
    e.preventDefault();
    setMfaError('');
    setMfaNotice('');
    const code = totpCode.replace(/\D/g, '').trim();
    if (code.length !== 6) {
      setMfaError('Enter the 6-digit code from your authenticator app.');
      return;
    }
    if (!supabase?.auth?.mfa || !enrollData?.factorId) return;

    setMfaSubmitting(true);
    try {
      const { data: challengeData, error: challengeErr } = await supabase.auth.mfa.challenge({
        factorId: enrollData.factorId,
      });
      if (challengeErr) throw challengeErr;

      const { error: verifyErr } = await supabase.auth.mfa.verify({
        factorId: enrollData.factorId,
        challengeId: challengeData.id,
        code,
      });
      if (verifyErr) throw verifyErr;

      setEnrollData(null);
      setTotpCode('');
      await loadMfaStatus();
      setMfaNotice('TWO-FACTOR AUTHENTICATION ENABLED');
      setTimeout(() => setMfaNotice(''), 3500);
    } catch (err) {
      setMfaError(err?.message || 'Invalid verification code. Check your authenticator app and try again.');
    } finally {
      setMfaSubmitting(false);
    }
  };

  const handleCancelEnroll2FA = async () => {
    setMfaError('');
    const factorId = enrollData?.factorId;
    setEnrollData(null);
    setTotpCode('');
    if (factorId && supabase?.auth?.mfa) {
      await supabase.auth.mfa.unenroll({ factorId }).catch(() => {});
    }
  };

  const handleDisable2FA = async () => {
    setMfaError('');
    setMfaNotice('');
    if (!supabase?.auth?.mfa || !verifiedFactor?.id) return;

    setMfaSubmitting(true);
    try {
      const { error } = await supabase.auth.mfa.unenroll({ factorId: verifiedFactor.id });
      if (error) throw error;
      setVerifiedFactor(null);
      setMfaNotice('TWO-FACTOR AUTHENTICATION DISABLED');
      setTimeout(() => setMfaNotice(''), 3000);
    } catch (err) {
      setMfaError(err?.message || 'Unable to disable 2FA. Sign in again with your 2FA code to remove this authenticator.');
    } finally {
      setMfaSubmitting(false);
    }
  };

  const handleCopySecret = () => {
    if (!enrollData?.secret) return;
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(enrollData.secret);
      setSecretCopied(true);
      setTimeout(() => setSecretCopied(false), 2000);
    }
  };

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

  const handleAvatarFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setSaveError('Avatar image must be 2MB or smaller.');
      return;
    }
    setSaveError('');
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (!dataUrl) return;
      setAvatarUrl(dataUrl);
      if (userId) {
        try {
          localStorage.setItem(`1ntegr_avatar_${userId}`, dataUrl);
        } catch {}
      }
      setSavedNotice('AVATAR UPDATED');
      setTimeout(() => setSavedNotice(''), 2400);
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    setSaveError('');
    setSavedNotice('');
    const cleanName = displayName.trim();
    const cleanEmail = email.trim();

    if (!supabase) {
      setSavedNotice('CHANGES SAVED');
      setTimeout(() => setSavedNotice(''), 2200);
      return;
    }

    setSaving(true);
    try {
      const updates = {
        data: {
          full_name: cleanName,
          name: cleanName,
          workspace_name: cleanName,
        },
      };
      const emailChanged = Boolean(cleanEmail && cleanEmail.toLowerCase() !== originalEmail.toLowerCase());
      if (emailChanged) {
        updates.email = cleanEmail;
      }

      const { error } = await supabase.auth.updateUser(updates);
      if (error) throw error;

      if (emailChanged) {
        setSavedNotice('SAVED · CHECK EMAIL TO CONFIRM NEW ADDRESS');
      } else {
        setSavedNotice('CHANGES SAVED');
      }
      setTimeout(() => setSavedNotice(''), 3200);
    } catch (err) {
      setSaveError(err?.message || 'Unable to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const initials = getInitials(displayName, email);
  const twoFAEnabled = Boolean(verifiedFactor);

  return (
    <div
      className="sigma-mono-scroll acc-page-root"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '18px',
        fontFamily: sans,
        minHeight: '100%',
        background: '#000000',
        color: '#ffffff',
        padding: '22px 3vw 48px 3vw',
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

      <div className="acc-page-inner" style={{ position: 'relative', zIndex: 1, maxWidth: '1040px', width: '100%', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '18px' }}>
        {/* Top Header with Aligned Return Button */}
        <div
          className="acc-page-header"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            gap: '12px',
            flexWrap: 'wrap',
            paddingBottom: '14px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          }}
        >
          <div>
            <div
              style={{
                fontSize: '9px',
                color: '#10b981',
                fontFamily: mono,
                textTransform: 'uppercase',
                letterSpacing: '0.12em',
                marginBottom: '5px',
                fontWeight: '700',
              }}
            >
              SYSTEM IDENTITY // SETTINGS &amp; BILLING
            </div>
            <h1
              className="acc-page-title"
              style={{
                fontSize: 'clamp(19px, 2vw, 23px)',
                fontWeight: '700',
                color: '#ffffff',
                letterSpacing: '-0.03em',
                margin: 0,
                lineHeight: 1.12,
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
              gap: '7px',
              background: '#080808',
              border: '1px solid rgba(255, 255, 255, 0.14)',
              borderRadius: '7px',
              padding: '6px 12px',
              color: '#e4e4e7',
              fontSize: '11.5px',
              fontWeight: '600',
              fontFamily: sans,
              cursor: 'pointer',
              transition: 'all 0.18s ease',
            }}
          >
            <IconReturn size={12} />
            Return
          </button>
        </div>

        {/* Main Split: Sidebar + Active Content Panel */}
        <div className="acc-split" style={{ display: 'flex', gap: '18px', alignItems: 'flex-start' }}>
          {/* Left Sidebar */}
          <div className="acc-sidebar" style={{ width: '190px', flexShrink: 0, display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div
              className="acc-sidebar-label"
              style={{
                fontSize: '8.5px',
                fontWeight: '600',
                color: '#52525b',
                fontFamily: mono,
                textTransform: 'uppercase',
                letterSpacing: '0.12em',
                padding: '0 10px 6px 10px',
              }}
            >
              Configuration
            </div>
            <div className="acc-tab-list" style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    type="button"
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`acc-tab-btn${!isActive ? ' acc-tab-hover' : ''}`}
                    style={{
                      position: 'relative',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '9px',
                      width: '100%',
                      textAlign: 'left',
                      padding: '8px 11px',
                      borderRadius: '7px',
                      cursor: 'pointer',
                      fontSize: '12px',
                      fontWeight: isActive ? '600' : '500',
                      fontFamily: sans,
                      letterSpacing: '-0.01em',
                      color: isActive ? '#ffffff' : '#a1a1aa',
                      background: isActive ? '#0a0f0d' : 'transparent',
                      border: isActive ? '1px solid rgba(16, 185, 129, 0.45)' : '1px solid transparent',
                      transition: 'all 0.18s ease',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {isActive && (
                      <span
                        className="acc-tab-bar"
                        style={{
                          position: 'absolute',
                          left: '-1px',
                          top: '6px',
                          bottom: '6px',
                          width: '2px',
                          borderRadius: '2px',
                          background: '#10b981',
                        }}
                      />
                    )}
                    <Icon size={13} />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Main Content Area */}
          {activeTab === 'Billing & Plans' ? (
            <div
              style={{
                flex: 1,
                minWidth: 0,
                width: '100%',
                border: '1px solid rgba(255, 255, 255, 0.09)',
                borderRadius: '10px',
                overflow: 'hidden',
                background: '#000000',
              }}
            >
              <BillingPage onNavigateToApi={onNavigateToApi} embedded={true} />
            </div>
          ) : (
            <div
              className="acc-panel-card"
              style={{
                position: 'relative',
                flex: 1,
                width: '100%',
                background: '#060606',
                border: '1px solid rgba(255, 255, 255, 0.09)',
                borderRadius: '10px',
                padding: '20px 22px',
                minWidth: 0,
                boxSizing: 'border-box',
              }}
            >
              <CornerReticles />

              {activeTab === 'Profile' && (
                <div>
                  <div style={{ marginBottom: '18px', paddingBottom: '12px', borderBottom: '1px solid rgba(255, 255, 255, 0.06)' }}>
                    <div style={{ fontFamily: mono, fontSize: '8.5px', color: '#10b981', letterSpacing: '0.1em', marginBottom: '4px', fontWeight: '700' }}>
                      01 // OPERATOR PROFILE
                    </div>
                    <h3 style={{ fontSize: '15px', fontWeight: '650', color: '#ffffff', letterSpacing: '-0.02em', margin: 0 }}>
                      Public Profile
                    </h3>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '20px' }}>
                    <div
                      style={{
                        width: '52px',
                        height: '52px',
                        borderRadius: '9px',
                        background: '#0d0d0d',
                        border: '1px solid rgba(255, 255, 255, 0.2)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '16px',
                        fontWeight: '700',
                        fontFamily: mono,
                        letterSpacing: '0.04em',
                        color: '#ffffff',
                        position: 'relative',
                        overflow: 'visible',
                        flexShrink: 0,
                      }}
                    >
                      {avatarUrl ? (
                        <img
                          src={avatarUrl}
                          alt={displayName || 'Profile avatar'}
                          style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '8px' }}
                        />
                      ) : (
                        initials
                      )}
                      <span
                        style={{
                          position: 'absolute',
                          bottom: '-3px',
                          right: '-3px',
                          width: '9px',
                          height: '9px',
                          borderRadius: '50%',
                          background: '#10b981',
                          border: '2px solid #060606',
                        }}
                      />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                      <input
                        ref={avatarInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/svg+xml"
                        onChange={handleAvatarFileChange}
                        style={{ display: 'none' }}
                      />
                      <button
                        type="button"
                        onClick={() => avatarInputRef.current?.click()}
                        className="acc-outline-btn"
                        style={{
                          background: '#0c0c0c',
                          color: '#ffffff',
                          border: '1px solid rgba(255, 255, 255, 0.16)',
                          padding: '6px 12px',
                          borderRadius: '6px',
                          fontSize: '11.5px',
                          fontWeight: '600',
                          fontFamily: sans,
                          cursor: 'pointer',
                          transition: 'all 0.18s ease',
                          alignSelf: 'flex-start',
                        }}
                      >
                        Change Avatar
                      </button>
                      <span style={{ fontFamily: mono, fontSize: '9px', color: '#71717a' }}>
                        PNG, JPG or SVG · Max 2MB
                      </span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', maxWidth: '380px' }}>
                    <div>
                      <label
                        style={{
                          display: 'block',
                          fontSize: '9px',
                          color: '#a1a1aa',
                          fontWeight: '600',
                          fontFamily: mono,
                          textTransform: 'uppercase',
                          letterSpacing: '0.08em',
                          marginBottom: '6px',
                        }}
                      >
                        Display Name
                      </label>
                      <input
                        type="text"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Your name"
                        className="acc-input"
                        style={{
                          width: '100%',
                          background: '#000000',
                          border: '1px solid rgba(255, 255, 255, 0.12)',
                          padding: '8px 11px',
                          borderRadius: '7px',
                          color: '#ffffff',
                          outline: 'none',
                          fontSize: '12.5px',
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
                          fontSize: '9px',
                          color: '#a1a1aa',
                          fontWeight: '600',
                          fontFamily: mono,
                          textTransform: 'uppercase',
                          letterSpacing: '0.08em',
                          marginBottom: '6px',
                        }}
                      >
                        Email Address
                      </label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="acc-input"
                        style={{
                          width: '100%',
                          background: '#000000',
                          border: '1px solid rgba(255, 255, 255, 0.12)',
                          padding: '8px 11px',
                          borderRadius: '7px',
                          color: '#ffffff',
                          outline: 'none',
                          fontSize: '12px',
                          fontFamily: mono,
                          boxSizing: 'border-box',
                          transition: 'border-color 0.18s ease',
                        }}
                      />
                    </div>
                    {saveError && (
                      <div style={{ fontFamily: mono, fontSize: '10px', color: '#fca5a5' }}>
                        // {saveError}
                      </div>
                    )}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '4px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={handleSave}
                        className="acc-primary-btn"
                        style={{
                          background: '#10b981',
                          color: '#000000',
                          border: 'none',
                          padding: '8px 16px',
                          borderRadius: '7px',
                          fontSize: '12px',
                          fontWeight: '700',
                          fontFamily: sans,
                          cursor: saving ? 'not-allowed' : 'pointer',
                          opacity: saving ? 0.7 : 1,
                          transition: 'all 0.18s ease',
                        }}
                      >
                        {saving ? 'Saving...' : 'Save Changes'}
                      </button>
                      {savedNotice && (
                        <span style={{ fontFamily: mono, fontSize: '10px', color: '#10b981' }}>
                          // {savedNotice}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'Account Settings' && (
                <div>
                  <div style={{ marginBottom: '18px', paddingBottom: '12px', borderBottom: '1px solid rgba(255, 255, 255, 0.06)' }}>
                    <div style={{ fontFamily: mono, fontSize: '8.5px', color: '#10b981', letterSpacing: '0.1em', marginBottom: '4px', fontWeight: '700' }}>
                      02 // SECURITY PROTOCOL
                    </div>
                    <h3 style={{ fontSize: '15px', fontWeight: '650', color: '#ffffff', letterSpacing: '-0.02em', margin: 0 }}>
                      Security &amp; Preferences
                    </h3>
                  </div>

                  <div
                    style={{
                      background: '#0a0a0a',
                      border: '1px solid rgba(255, 255, 255, 0.08)',
                      borderRadius: '9px',
                      padding: '16px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '14px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                          <span style={{ fontSize: '13px', fontWeight: '600', color: '#ffffff' }}>
                            Two-Factor Authentication (TOTP)
                          </span>
                          <span
                            style={{
                              fontFamily: mono,
                              fontSize: '8.5px',
                              fontWeight: '700',
                              padding: '2px 6px',
                              borderRadius: '4px',
                              background: twoFAEnabled ? '#10b981' : 'rgba(255,255,255,0.06)',
                              color: twoFAEnabled ? '#000000' : '#a1a1aa',
                              border: '1px solid rgba(255,255,255,0.14)',
                            }}
                          >
                            {mfaLoading ? 'CHECKING' : twoFAEnabled ? 'ACTIVE' : 'INACTIVE'}
                          </span>
                        </div>
                        <div style={{ fontSize: '11.5px', color: '#71717a', lineHeight: 1.45 }}>
                          Protect your account with a 6-digit authenticator app (Google Authenticator, Authy, 1Password).
                        </div>
                      </div>

                      {!enrollData && (
                        <button
                          type="button"
                          disabled={mfaSubmitting || mfaLoading}
                          onClick={twoFAEnabled ? handleDisable2FA : handleStartEnroll2FA}
                          className={twoFAEnabled ? 'acc-outline-btn' : 'acc-primary-btn'}
                          style={{
                            background: twoFAEnabled ? 'transparent' : '#10b981',
                            color: twoFAEnabled ? '#ffffff' : '#000000',
                            border: twoFAEnabled ? '1px solid rgba(255,255,255,0.22)' : 'none',
                            padding: '7px 13px',
                            borderRadius: '6px',
                            fontSize: '11.5px',
                            fontWeight: '700',
                            fontFamily: sans,
                            cursor: mfaSubmitting || mfaLoading ? 'not-allowed' : 'pointer',
                            opacity: mfaSubmitting || mfaLoading ? 0.65 : 1,
                            transition: 'all 0.18s ease',
                          }}
                        >
                          {mfaSubmitting
                            ? twoFAEnabled
                              ? 'Disabling...'
                              : 'Generating QR...'
                            : twoFAEnabled
                            ? 'Disable 2FA'
                            : 'Enable 2FA'}
                        </button>
                      )}
                    </div>

                    {/* Real TOTP QR Enrollment & Verification Box */}
                    {enrollData && (
                      <div
                        className="acc-mfa-box"
                        style={{
                          background: '#050706',
                          border: '1px solid rgba(16, 185, 129, 0.35)',
                          borderRadius: '8px',
                          padding: '14px',
                          display: 'flex',
                          gap: '16px',
                          alignItems: 'flex-start',
                          flexWrap: 'wrap',
                        }}
                      >
                        {enrollData.qrCode && (
                          <div
                            style={{
                              background: '#ffffff',
                              padding: '8px',
                              borderRadius: '8px',
                              width: '132px',
                              height: '132px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0,
                              boxSizing: 'border-box',
                            }}
                          >
                            <img
                              src={enrollData.qrCode}
                              alt="Scan 1ntegr 2FA QR Code"
                              style={{ width: '100%', height: '100%', display: 'block' }}
                            />
                          </div>
                        )}

                        <form
                          onSubmit={handleVerifyEnroll2FA}
                          style={{ flex: 1, minWidth: '210px', display: 'flex', flexDirection: 'column', gap: '10px' }}
                        >
                          <div style={{ fontFamily: mono, fontSize: '9px', color: '#10b981', fontWeight: '700', letterSpacing: '0.08em' }}>
                            STEP 1 // SCAN QR OR COPY SETUP KEY
                          </div>
                          <div style={{ fontSize: '11.5px', color: '#a1a1aa', lineHeight: 1.45 }}>
                            Scan the QR code with your authenticator app, or enter the manual secret key below:
                          </div>

                          {enrollData.secret && (
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '8px',
                                background: '#000000',
                                border: '1px solid rgba(255,255,255,0.1)',
                                borderRadius: '6px',
                                padding: '6px 9px',
                              }}
                            >
                              <code style={{ fontFamily: mono, fontSize: '10.5px', color: '#e4e4e7', wordBreak: 'break-all' }}>
                                {enrollData.secret}
                              </code>
                              <button
                                type="button"
                                onClick={handleCopySecret}
                                style={{
                                  background: 'transparent',
                                  border: '1px solid rgba(255,255,255,0.16)',
                                  borderRadius: '4px',
                                  color: secretCopied ? '#10b981' : '#d4d4d8',
                                  padding: '3px 7px',
                                  fontFamily: mono,
                                  fontSize: '9px',
                                  fontWeight: '700',
                                  cursor: 'pointer',
                                  flexShrink: 0,
                                }}
                              >
                                {secretCopied ? 'COPIED' : 'COPY'}
                              </button>
                            </div>
                          )}

                          <div style={{ fontFamily: mono, fontSize: '9px', color: '#10b981', fontWeight: '700', letterSpacing: '0.08em', marginTop: '2px' }}>
                            STEP 2 // ENTER 6-DIGIT CODE TO VERIFY
                          </div>

                          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                            <input
                              type="text"
                              inputMode="numeric"
                              autoComplete="one-time-code"
                              maxLength={6}
                              value={totpCode}
                              onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                              placeholder="000000"
                              className="acc-input"
                              style={{
                                width: '126px',
                                background: '#000000',
                                border: '1px solid rgba(255, 255, 255, 0.16)',
                                padding: '8px 10px',
                                borderRadius: '6px',
                                color: '#ffffff',
                                outline: 'none',
                                fontSize: '14px',
                                fontFamily: mono,
                                letterSpacing: '0.24em',
                                textAlign: 'center',
                                boxSizing: 'border-box',
                              }}
                            />
                            <button
                              type="submit"
                              disabled={mfaSubmitting || totpCode.length !== 6}
                              className="acc-primary-btn"
                              style={{
                                background: totpCode.length === 6 ? '#10b981' : '#141414',
                                color: totpCode.length === 6 ? '#000000' : '#52525b',
                                border: 'none',
                                padding: '8px 13px',
                                borderRadius: '6px',
                                fontSize: '11.5px',
                                fontWeight: '700',
                                fontFamily: sans,
                                cursor: totpCode.length === 6 && !mfaSubmitting ? 'pointer' : 'not-allowed',
                              }}
                            >
                              {mfaSubmitting ? 'Verifying...' : 'Verify & Activate'}
                            </button>
                            <button
                              type="button"
                              disabled={mfaSubmitting}
                              onClick={handleCancelEnroll2FA}
                              style={{
                                background: 'transparent',
                                color: '#a1a1aa',
                                border: '1px solid rgba(255,255,255,0.14)',
                                padding: '8px 11px',
                                borderRadius: '6px',
                                fontSize: '11.5px',
                                fontWeight: '600',
                                fontFamily: sans,
                                cursor: 'pointer',
                              }}
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      </div>
                    )}

                    {mfaError && (
                      <div style={{ fontFamily: mono, fontSize: '10px', color: '#fca5a5', background: 'rgba(127,29,29,0.2)', border: '1px solid rgba(248,113,113,0.35)', borderRadius: '6px', padding: '7px 10px' }}>
                        // {mfaError}
                      </div>
                    )}

                    {mfaNotice && (
                      <div style={{ fontFamily: mono, fontSize: '10px', color: '#10b981', background: 'rgba(2,44,22,0.45)', border: '1px solid rgba(16,185,129,0.4)', borderRadius: '6px', padding: '7px 10px' }}>
                        // {mfaNotice}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'Analytics' && (
                <div>
                  <div style={{ marginBottom: '18px', paddingBottom: '12px', borderBottom: '1px solid rgba(255, 255, 255, 0.06)' }}>
                    <div style={{ fontFamily: mono, fontSize: '8.5px', color: '#10b981', letterSpacing: '0.1em', marginBottom: '4px', fontWeight: '700' }}>
                      03 // LIVE USAGE TELEMETRY
                    </div>
                    <h3 style={{ fontSize: '15px', fontWeight: '650', color: '#ffffff', letterSpacing: '-0.02em', margin: 0 }}>
                      Workspace Usage ({billingSnap.monthKey})
                    </h3>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '12px' }}>
                    <div style={{ background: '#0a0a0a', border: '1px solid rgba(255, 255, 255, 0.08)', borderRadius: '9px', padding: '16px' }}>
                      <div style={{ fontSize: '9px', color: '#71717a', fontWeight: '600', fontFamily: mono, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '8px' }}>
                        Scans Executed This Month
                      </div>
                      <div style={{ fontSize: '24px', fontWeight: '700', fontFamily: mono, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums', color: '#ffffff' }}>
                        {billingSnap.scansUsed}
                        <span style={{ fontSize: '12px', color: '#71717a', marginLeft: '5px' }}>
                          / {billingSnap.plan === 'premium' ? '∞' : billingSnap.scanLimit}
                        </span>
                      </div>
                      <div style={{ fontSize: '10.5px', color: '#10b981', fontFamily: mono, marginTop: '6px' }}>
                        Active Plan: {billingSnap.plan.toUpperCase()}
                      </div>
                    </div>

                    <div style={{ background: '#0a0a0a', border: '1px solid rgba(255, 255, 255, 0.08)', borderRadius: '9px', padding: '16px' }}>
                      <div style={{ fontSize: '9px', color: '#71717a', fontWeight: '600', fontFamily: mono, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '8px' }}>
                        Enterprise API License
                      </div>
                      <div style={{ fontSize: '19px', fontWeight: '700', fontFamily: mono, letterSpacing: '-0.025em', color: apiSnap.status === 'approved' ? '#10b981' : '#ffffff' }}>
                        {apiSnap.status === 'approved' ? 'APPROVED' : apiSnap.status === 'pending' ? 'PENDING' : 'LOCKED'}
                      </div>
                      <div style={{ fontSize: '11px', color: '#71717a', marginTop: '7px' }}>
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
          .acc-split { flex-direction: column; gap: 14px !important; }
          .acc-sidebar { width: 100% !important; }
          .acc-sidebar-label { display: none !important; }
          .acc-tab-list {
            flex-direction: row !important;
            flex-wrap: wrap !important;
            gap: 6px !important;
          }
          .acc-tab-btn {
            width: auto !important;
            padding: 7px 10px !important;
            font-size: 11.5px !important;
          }
          .acc-tab-bar { display: none !important; }
        }
        @media (max-width: 768px) {
          .acc-page-root { padding: 14px 14px 36px 14px !important; }
          .acc-page-inner { gap: 14px !important; }
          .acc-page-header { padding-bottom: 12px !important; }
          .acc-page-title { font-size: 18px !important; }
          .acc-panel-card { padding: 14px !important; }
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