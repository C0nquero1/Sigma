import React, { useState, useEffect } from 'react';
import BrandMark from './BrandMark';
import { supabase } from '../lib/supabaseClient';

const sans = "'Inter', 'SF Pro Display', -apple-system, BlinkMacSystemFont, sans-serif";
const mono = "'JetBrains Mono', 'Geist Mono', ui-monospace, SFMono-Regular, monospace";

/* --- Architectural Brand & Field Icons --- */
const SigmaMark = ({ size = 16 }) => <BrandMark size={size} />;

const IconWorkspace = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square">
    <rect x="3.5" y="4" width="17" height="16" rx="1.5" />
    <line x1="8" y1="9" x2="11" y2="9" />
    <line x1="13" y1="9" x2="16" y2="9" />
    <line x1="8" y1="13" x2="11" y2="13" />
    <line x1="13" y1="13" x2="16" y2="13" />
    <path d="M10 20V16.5H14V20" stroke="#10b981" />
  </svg>
);

const IconMail = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square">
    <rect x="3" y="5" width="18" height="14" rx="1.5" />
    <polyline points="3.5 6.5 12 13 20.5 6.5" />
  </svg>
);

const IconLock = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square">
    <rect x="4.5" y="10.5" width="15" height="10" rx="1.5" />
    <path d="M8 10.5V7.5A4 4 0 0 1 16 7.5V10.5" />
    <rect x="11.2" y="14.5" width="1.6" height="2.4" fill="#10b981" stroke="none" />
  </svg>
);

const IconArrowRight = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="square">
    <line x1="5" y1="12" x2="19" y2="12" />
    <polyline points="13 6 19 12 13 18" />
  </svg>
);

const IconMailCheck = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="1.8" strokeLinecap="square">
    <path d="M21 10.5V6.5A1.5 1.5 0 0 0 19.5 5H4.5A1.5 1.5 0 0 0 3 6.5V17.5A1.5 1.5 0 0 0 4.5 19H12" />
    <polyline points="3.5 6.5 12 13 20.5 6.5" />
    <polyline points="15.5 17.5 17.5 19.5 21.5 15" strokeWidth="2.2" />
  </svg>
);

const IconShieldCheck = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="1.8" strokeLinecap="square">
    <path d="M12 3L19.5 6.2V12.2C19.5 16.8 16.3 19.9 12 21.5C7.7 19.9 4.5 16.8 4.5 12.2V6.2L12 3Z" />
    <polyline points="8.8 12.2 11 14.4 15.6 9.8" strokeWidth="2.2" />
  </svg>
);

const CornerReticles = ({ color = 'rgba(16, 185, 129, 0.55)', size = 9 }) => (
  <>
    <span style={{ position: 'absolute', top: -1, left: -1, width: size, height: size, borderTop: `1.5px solid ${color}`, borderLeft: `1.5px solid ${color}`, pointerEvents: 'none' }} />
    <span style={{ position: 'absolute', top: -1, right: -1, width: size, height: size, borderTop: `1.5px solid ${color}`, borderRight: `1.5px solid ${color}`, pointerEvents: 'none' }} />
    <span style={{ position: 'absolute', bottom: -1, left: -1, width: size, height: size, borderBottom: `1.5px solid ${color}`, borderLeft: `1.5px solid ${color}`, pointerEvents: 'none' }} />
    <span style={{ position: 'absolute', bottom: -1, right: -1, width: size, height: size, borderBottom: `1.5px solid ${color}`, borderRight: `1.5px solid ${color}`, pointerEvents: 'none' }} />
  </>
);

const AuthMatrixGrid = () => (
  <div style={{ position: 'absolute', inset: 0, zIndex: 0, overflow: 'hidden', pointerEvents: 'none' }}>
    <div
      style={{
        width: '100%',
        height: '100%',
        backgroundImage:
          'radial-gradient(rgba(255,255,255,0.08) 1px, transparent 1px), linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)',
        backgroundSize: '26px 26px, 120px 120px, 120px 120px',
        maskImage: 'radial-gradient(ellipse 75% 70% at 50% 45%, #000 35%, transparent 100%)',
        WebkitMaskImage: 'radial-gradient(ellipse 75% 70% at 50% 45%, #000 35%, transparent 100%)',
      }}
    />
    <div
      style={{
        position: 'absolute',
        top: '18%',
        left: '50%',
        transform: 'translateX(-50%)',
        width: '520px',
        height: '280px',
        background: 'radial-gradient(circle, rgba(6, 78, 59, 0.28) 0%, rgba(2, 44, 22, 0.1) 50%, transparent 75%)',
        filter: 'blur(42px)',
      }}
    />
  </div>
);

const findVerifiedTotpFactorId = async () => {
  if (!supabase?.auth?.mfa?.listFactors) return null;
  const { data, error } = await supabase.auth.mfa.listFactors();
  if (error) throw error;
  const totpFactors = Array.isArray(data?.totp)
    ? data.totp
    : Array.isArray(data?.all)
    ? data.all.filter((f) => f.factor_type === 'totp')
    : [];
  const verified = totpFactors.find((f) => f.status === 'verified');
  return verified?.id || null;
};

export default function AuthPage({ initialMode = 'login', onNavigate, onAuthenticated, isModal = false }) {
  // 'auth' | 'signup-success' | 'forgot' | 'forgot-sent' | 'recovery' | 'recovery-success' | 'mfa'
  const [authView, setAuthView] = useState(
    initialMode === 'recovery' ? 'recovery' : initialMode === 'mfa' ? 'mfa' : 'auth'
  );
  const [isLogin, setIsLogin] = useState(initialMode === 'login');
  const [workspaceName, setWorkspaceName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [mfaFactorId, setMfaFactorId] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [authError, setAuthError] = useState('');
  const [registeredEmail, setRegisteredEmail] = useState('');
  const [resending, setResending] = useState(false);
  const [resendStatus, setResendStatus] = useState('');

  useEffect(() => {
    if (initialMode === 'recovery') {
      setAuthView('recovery');
    } else if (initialMode === 'mfa') {
      setAuthView('mfa');
    } else {
      setAuthView('auth');
      setIsLogin(initialMode === 'login');
    }
    setAuthError('');
    setResendStatus('');
  }, [initialMode]);

  // Load verified TOTP factor whenever entering the 2FA verification step (handles OAuth & reloads)
  useEffect(() => {
    if (authView !== 'mfa' || !supabase) return;
    let active = true;
    findVerifiedTotpFactorId()
      .then((id) => {
        if (active && id) setMfaFactorId(id);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [authView]);

  const completeAuth = () => {
    if (onAuthenticated) {
      onAuthenticated();
    } else {
      onNavigate('platform');
    }
  };

  const handleOAuth = async (provider) => {
    setAuthError('');
    if (!supabase) {
      setAuthError('Authentication service is not configured. Check VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in Vercel and redeploy.');
      return;
    }
    setSubmitting(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/`,
      },
    });
    if (error) {
      setSubmitting(false);
      setAuthError(error.message);
    }
  };

  const handleEmailSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    if (!supabase) {
      setAuthError('Authentication service is not configured. Check VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in Vercel and redeploy.');
      return;
    }
    if (!email.trim() || !password) {
      setAuthError('Enter your email address and password.');
      return;
    }
    setSubmitting(true);
    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;

        // Check if account requires 2FA verification (AAL2) before entering the platform
        if (supabase.auth.mfa?.getAuthenticatorAssuranceLevel) {
          const { data: aalData } = await supabase.auth.mfa
            .getAuthenticatorAssuranceLevel()
            .catch(() => ({ data: null }));
          if (aalData?.nextLevel === 'aal2' && aalData?.currentLevel !== 'aal2') {
            const factorId = await findVerifiedTotpFactorId().catch(() => null);
            if (factorId) setMfaFactorId(factorId);
            setPassword('');
            setMfaCode('');
            setAuthView('mfa');
            return;
          }
        }

        completeAuth();
      } else {
        const cleanEmail = email.trim();
        const cleanWorkspace = workspaceName.trim();
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: {
              workspace_name: cleanWorkspace,
              full_name: cleanWorkspace,
              name: cleanWorkspace,
            },
            emailRedirectTo: `${window.location.origin}/`,
          },
        });
        if (error) throw error;
        const isRealNewUser = !Array.isArray(data?.user?.identities) || data.user.identities.length > 0;
        if (isRealNewUser && data?.user?.id) {
          try {
            localStorage.setItem(`1ntegr_pending_signup_billing_${data.user.id}`, '1');
          } catch {
            // ignore storage restrictions
          }
        }
        if (data?.session) {
          completeAuth();
        } else {
          setRegisteredEmail(cleanEmail);
          setPassword('');
          setResendStatus('');
          setAuthView('signup-success');
        }
      }
    } catch (err) {
      setAuthError(err?.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyMfa = async (e) => {
    e.preventDefault();
    setAuthError('');
    if (!supabase?.auth?.mfa) {
      setAuthError('Authentication service is not configured.');
      return;
    }
    const cleanCode = mfaCode.replace(/\D/g, '').trim();
    if (cleanCode.length !== 6) {
      setAuthError('Enter the 6-digit code from your authenticator app.');
      return;
    }

    setSubmitting(true);
    try {
      const factorId = mfaFactorId || (await findVerifiedTotpFactorId());
      if (!factorId) {
        throw new Error('No verified 2FA authenticator found for this account. Sign in again.');
      }

      const { data: challengeData, error: challengeErr } = await supabase.auth.mfa.challenge({
        factorId,
      });
      if (challengeErr) throw challengeErr;

      const { error: verifyErr } = await supabase.auth.mfa.verify({
        factorId,
        challengeId: challengeData.id,
        code: cleanCode,
      });
      if (verifyErr) throw verifyErr;

      setMfaCode('');
      completeAuth();
    } catch (err) {
      setAuthError(err?.message || 'Invalid verification code. Check your authenticator app and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelMfa = async () => {
    setAuthError('');
    setMfaCode('');
    setMfaFactorId('');
    if (supabase) {
      await supabase.auth.signOut().catch(() => {});
    }
    if (onNavigate) {
      onNavigate('login');
    } else {
      setAuthView('auth');
      setIsLogin(true);
    }
  };

  const handleResendConfirmation = async () => {
    if (!supabase || !registeredEmail || resending) return;
    setResending(true);
    setResendStatus('');
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: registeredEmail,
        options: {
          emailRedirectTo: `${window.location.origin}/`,
        },
      });
      if (error) throw error;
      setResendStatus('Confirmation email resent — check your inbox and spam folder.');
    } catch (err) {
      setResendStatus(err?.message || 'Unable to resend email right now. Please wait a moment and try again.');
    } finally {
      setResending(false);
    }
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    if (!supabase) {
      setAuthError('Authentication service is not configured.');
      return;
    }
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setAuthError('Enter the email address associated with your account.');
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: `${window.location.origin}/`,
      });
      if (error) throw error;
      setRegisteredEmail(cleanEmail);
      setResendStatus('');
      setAuthView('forgot-sent');
    } catch (err) {
      setAuthError(err?.message || 'Unable to send password reset link.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendReset = async () => {
    if (!supabase || !registeredEmail || resending) return;
    setResending(true);
    setResendStatus('');
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(registeredEmail, {
        redirectTo: `${window.location.origin}/`,
      });
      if (error) throw error;
      setResendStatus('Reset link resent — check your inbox and spam folder.');
    } catch (err) {
      setResendStatus(err?.message || 'Unable to resend reset link right now.');
    } finally {
      setResending(false);
    }
  };

  const handleUpdatePassword = async (e) => {
    e.preventDefault();
    setAuthError('');
    if (!supabase) {
      setAuthError('Authentication service is not configured.');
      return;
    }
    if (newPassword.length < 6) {
      setAuthError('Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setAuthError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setNewPassword('');
      setConfirmPassword('');
      setAuthView('recovery-success');
    } catch (err) {
      setAuthError(err?.message || 'Unable to update password. Request a new reset link and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="auth-page-root"
      style={{
        background: isModal ? 'rgba(0, 0, 0, 0.78)' : '#000000',
        backdropFilter: isModal ? 'blur(12px)' : 'none',
        WebkitBackdropFilter: isModal ? 'blur(12px)' : 'none',
        position: isModal ? 'fixed' : 'relative',
        inset: isModal ? 0 : 'auto',
        zIndex: isModal ? 10000 : 'auto',
        minHeight: '100vh',
        color: '#ffffff',
        fontFamily: sans,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        padding: '24px',
        boxSizing: 'border-box',
      }}
    >
      {!isModal && <AuthMatrixGrid />}

      {/* Back to Home Brand Button */}
      <button
        type="button"
        onClick={() => onNavigate('landing')}
        className="auth-brand-btn"
        style={{
          position: 'absolute',
          top: '28px',
          left: '4.5vw',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '10px',
          background: 'rgba(6, 8, 7, 0.85)',
          border: '1px solid rgba(255, 255, 255, 0.12)',
          borderRadius: '8px',
          padding: '7px 12px',
          color: '#ffffff',
          cursor: 'pointer',
          zIndex: 10,
          transition: 'border-color 0.18s ease',
        }}
      >
        <div
          style={{
            width: '24px',
            height: '24px',
            border: '1px solid rgba(255,255,255,0.2)',
            background: '#000000',
            borderRadius: '5px',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
          }}
        >
          <SigmaMark size={13} />
        </div>
        <span style={{ fontSize: '15px', fontWeight: '700', letterSpacing: '-0.03em' }}>1ntegr</span>
        <span
          style={{
            fontFamily: mono,
            fontSize: '9px',
            fontWeight: '700',
            color: '#10b981',
            background: 'rgba(2, 44, 22, 0.65)',
            border: '1px solid rgba(16, 185, 129, 0.35)',
            padding: '2px 6px',
            borderRadius: '4px',
            letterSpacing: '0.08em',
          }}
        >
          LIVE
        </span>
      </button>

      {/* Modernist Architectural Auth Card */}
      <div
        className="auth-card-shell"
        style={{
          position: 'relative',
          zIndex: 1,
          width: '100%',
          maxWidth: '420px',
          background: '#060807',
          border: '1px solid rgba(255, 255, 255, 0.12)',
          borderRadius: '12px',
          padding: '32px 30px',
          boxShadow: '0 36px 90px rgba(0, 0, 0, 0.92)',
          animation: 'fadeInUp 0.45s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        <CornerReticles color="rgba(16, 185, 129, 0.55)" size={9} />

        {authView === 'mfa' ? (
          /* ================================================================
             TWO-FACTOR AUTHENTICATION (TOTP) VERIFICATION STEP
             ================================================================ */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
              <span
                style={{
                  width: '6px',
                  height: '6px',
                  borderRadius: '50%',
                  background: '#10b981',
                  boxShadow: '0 0 8px rgba(16, 185, 129, 0.85)',
                }}
              />
              <span style={{ fontFamily: mono, fontSize: '9.5px', fontWeight: '700', color: '#10b981', letterSpacing: '0.1em' }}>
                ACCESS // 2FA VERIFICATION
              </span>
            </div>

            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '11px',
                background: 'rgba(2, 44, 22, 0.6)',
                border: '1px solid rgba(16, 185, 129, 0.45)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <IconShieldCheck size={22} />
            </div>

            <div>
              <h2 style={{ fontSize: '23px', fontWeight: '700', letterSpacing: '-0.035em', margin: '0 0 6px 0', color: '#ffffff', lineHeight: 1.15 }}>
                Two-factor verification
              </h2>
              <p style={{ fontSize: '13.5px', color: '#a1a1aa', margin: 0, lineHeight: 1.55 }}>
                Enter the 6-digit code from your authenticator app to unlock your 1ntegr workspace.
              </p>
            </div>

            <form style={{ display: 'flex', flexDirection: 'column', gap: '14px' }} onSubmit={handleVerifyMfa}>
              <div>
                <label className="auth-label">6-Digit Authenticator Code</label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  autoFocus
                  maxLength={6}
                  value={mfaCode}
                  onChange={(e) => {
                    setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                    if (authError) setAuthError('');
                  }}
                  placeholder="000000"
                  className="auth-input auth-otp-input"
                  required
                />
              </div>

              {authError && (
                <div style={{ fontFamily: mono, fontSize: '10.5px', color: '#fca5a5', background: 'rgba(127,29,29,0.22)', border: '1px solid rgba(248,113,113,0.35)', borderRadius: '6px', padding: '8px 10px' }}>
                  // {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || mfaCode.length !== 6}
                className="auth-btn-primary"
                style={{ marginTop: '4px', opacity: submitting || mfaCode.length !== 6 ? 0.65 : 1 }}
              >
                {submitting ? 'Verifying Code...' : 'Verify & Enter Platform'}
                <IconArrowRight size={15} />
              </button>
            </form>

            <div style={{ textAlign: 'center', paddingTop: '12px', borderTop: '1px solid rgba(255,255,255,0.06)', fontSize: '12px', color: '#a1a1aa' }}>
              <button
                type="button"
                onClick={handleCancelMfa}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  color: '#a1a1aa',
                  fontWeight: '500',
                  fontFamily: sans,
                  fontSize: '12px',
                  cursor: 'pointer',
                  textDecoration: 'underline',
                  textUnderlineOffset: '3px',
                }}
              >
                Sign out &amp; use another account
              </button>
            </div>
          </div>
        ) : authView === 'signup-success' ? (
          /* ================================================================
             DEDICATED ACCOUNT CREATED SUCCESS SCREEN
             ================================================================ */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
              <span
                style={{
                  width: '6px',
                  height: '6px',
                  borderRadius: '50%',
                  background: '#10b981',
                  boxShadow: '0 0 8px rgba(16, 185, 129, 0.85)',
                }}
              />
              <span style={{ fontFamily: mono, fontSize: '9.5px', fontWeight: '700', color: '#10b981', letterSpacing: '0.1em' }}>
                ACCESS // ACCOUNT CREATED
              </span>
            </div>

            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '11px',
                background: 'rgba(2, 44, 22, 0.6)',
                border: '1px solid rgba(16, 185, 129, 0.45)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <IconMailCheck size={22} />
            </div>

            <div>
              <h2 style={{ fontSize: '23px', fontWeight: '700', letterSpacing: '-0.035em', margin: '0 0 8px 0', color: '#ffffff', lineHeight: 1.15 }}>
                Check your email inbox
              </h2>
              <p style={{ fontSize: '13.5px', color: '#a1a1aa', margin: 0, lineHeight: 1.6 }}>
                Your 1ntegr workspace has been created. We sent a confirmation link to{' '}
                <strong style={{ color: '#ffffff', fontWeight: '600', wordBreak: 'break-word' }}>{registeredEmail}</strong>.
              </p>
            </div>

            <div
              style={{
                background: '#000000',
                border: '1px solid rgba(255, 255, 255, 0.09)',
                borderRadius: '9px',
                padding: '14px 16px',
                display: 'flex',
                flexDirection: 'column',
                gap: '9px',
              }}
            >
              <div style={{ fontFamily: mono, fontSize: '9.5px', color: '#10b981', fontWeight: '700', letterSpacing: '0.08em' }}>
                NEXT STEPS
              </div>
              <div style={{ fontSize: '12.5px', color: '#d4d4d8', lineHeight: 1.55 }}>
                1. Open the confirmation email in your inbox (or check Spam / Promotions).
              </div>
              <div style={{ fontSize: '12.5px', color: '#d4d4d8', lineHeight: 1.55 }}>
                2. Click the verification link to activate your account, then sign in below.
              </div>
            </div>

            {resendStatus && (
              <div
                style={{
                  fontFamily: mono,
                  fontSize: '10.5px',
                  color: '#a7f3d0',
                  background: 'rgba(2, 44, 22, 0.45)',
                  border: '1px solid rgba(16, 185, 129, 0.4)',
                  borderRadius: '6px',
                  padding: '8px 10px',
                  lineHeight: 1.45,
                }}
              >
                // {resendStatus}
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setAuthView('auth');
                setIsLogin(true);
                setAuthError('');
              }}
              className="auth-btn-primary"
            >
              Proceed to Sign In
              <IconArrowRight size={15} />
            </button>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '12px',
                flexWrap: 'wrap',
                paddingTop: '12px',
                borderTop: '1px solid rgba(255, 255, 255, 0.06)',
                fontSize: '12px',
                color: '#a1a1aa',
              }}
            >
              <button
                type="button"
                disabled={resending}
                onClick={handleResendConfirmation}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  color: '#10b981',
                  fontWeight: '600',
                  fontFamily: sans,
                  fontSize: '12px',
                  cursor: resending ? 'not-allowed' : 'pointer',
                  textDecoration: 'underline',
                  textUnderlineOffset: '3px',
                }}
              >
                {resending ? 'Resending...' : 'Resend confirmation email'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setAuthView('auth');
                  setIsLogin(false);
                  setAuthError('');
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  color: '#a1a1aa',
                  fontWeight: '500',
                  fontFamily: sans,
                  fontSize: '12px',
                  cursor: 'pointer',
                }}
              >
                Use a different email
              </button>
            </div>
          </div>
        ) : authView === 'forgot' ? (
          /* ================================================================
             FORGOT PASSWORD REQUEST SCREEN
             ================================================================ */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
              <span
                style={{
                  width: '6px',
                  height: '6px',
                  borderRadius: '50%',
                  background: '#10b981',
                  boxShadow: '0 0 8px rgba(16, 185, 129, 0.85)',
                }}
              />
              <span style={{ fontFamily: mono, fontSize: '9.5px', fontWeight: '700', color: '#a1a1aa', letterSpacing: '0.1em' }}>
                ACCESS // PASSWORD RECOVERY
              </span>
            </div>

            <div>
              <h2 style={{ fontSize: '23px', fontWeight: '700', letterSpacing: '-0.035em', margin: '0 0 6px 0', color: '#ffffff', lineHeight: 1.15 }}>
                Reset your password
              </h2>
              <p style={{ fontSize: '13.5px', color: '#a1a1aa', margin: 0, lineHeight: 1.55 }}>
                Enter your account email and we&apos;ll send a secure link to set a new password.
              </p>
            </div>

            <form style={{ display: 'flex', flexDirection: 'column', gap: '14px' }} onSubmit={handleForgotSubmit}>
              <div>
                <label className="auth-label">Email Address</label>
                <div className="input-group">
                  <span className="input-icon">
                    <IconMail size={15} />
                  </span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="auth-input"
                    required
                  />
                </div>
              </div>

              {authError && (
                <div style={{ fontFamily: mono, fontSize: '10.5px', color: '#fca5a5', background: 'rgba(127,29,29,0.22)', border: '1px solid rgba(248,113,113,0.35)', borderRadius: '6px', padding: '8px 10px' }}>
                  // {authError}
                </div>
              )}

              <button type="submit" disabled={submitting} className="auth-btn-primary" style={{ marginTop: '4px', opacity: submitting ? 0.7 : 1 }}>
                {submitting ? 'Sending Reset Link...' : 'Send Reset Link'}
                <IconArrowRight size={15} />
              </button>
            </form>

            <div style={{ textAlign: 'center', paddingTop: '12px', borderTop: '1px solid rgba(255,255,255,0.06)', fontSize: '12.5px', color: '#a1a1aa' }}>
              Remembered your password?{' '}
              <button
                type="button"
                onClick={() => {
                  setAuthView('auth');
                  setIsLogin(true);
                  setAuthError('');
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  color: '#ffffff',
                  fontWeight: '600',
                  fontFamily: sans,
                  fontSize: '12.5px',
                  cursor: 'pointer',
                  textDecoration: 'underline',
                  textUnderlineOffset: '3px',
                }}
              >
                Back to Sign in
              </button>
            </div>
          </div>
        ) : authView === 'forgot-sent' ? (
          /* ================================================================
             PASSWORD RESET EMAIL SENT SCREEN
             ================================================================ */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
              <span
                style={{
                  width: '6px',
                  height: '6px',
                  borderRadius: '50%',
                  background: '#10b981',
                  boxShadow: '0 0 8px rgba(16, 185, 129, 0.85)',
                }}
              />
              <span style={{ fontFamily: mono, fontSize: '9.5px', fontWeight: '700', color: '#10b981', letterSpacing: '0.1em' }}>
                ACCESS // RESET LINK SENT
              </span>
            </div>

            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '11px',
                background: 'rgba(2, 44, 22, 0.6)',
                border: '1px solid rgba(16, 185, 129, 0.45)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <IconMailCheck size={22} />
            </div>

            <div>
              <h2 style={{ fontSize: '23px', fontWeight: '700', letterSpacing: '-0.035em', margin: '0 0 8px 0', color: '#ffffff', lineHeight: 1.15 }}>
                Check your email
              </h2>
              <p style={{ fontSize: '13.5px', color: '#a1a1aa', margin: 0, lineHeight: 1.6 }}>
                We sent a password reset link to{' '}
                <strong style={{ color: '#ffffff', fontWeight: '600', wordBreak: 'break-word' }}>{registeredEmail}</strong>. Open the link to choose a new password.
              </p>
            </div>

            {resendStatus && (
              <div
                style={{
                  fontFamily: mono,
                  fontSize: '10.5px',
                  color: '#a7f3d0',
                  background: 'rgba(2, 44, 22, 0.45)',
                  border: '1px solid rgba(16, 185, 129, 0.4)',
                  borderRadius: '6px',
                  padding: '8px 10px',
                  lineHeight: 1.45,
                }}
              >
                // {resendStatus}
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setAuthView('auth');
                setIsLogin(true);
                setAuthError('');
              }}
              className="auth-btn-primary"
            >
              Back to Sign In
              <IconArrowRight size={15} />
            </button>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '12px',
                flexWrap: 'wrap',
                paddingTop: '12px',
                borderTop: '1px solid rgba(255, 255, 255, 0.06)',
                fontSize: '12px',
                color: '#a1a1aa',
              }}
            >
              <button
                type="button"
                disabled={resending}
                onClick={handleResendReset}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  color: '#10b981',
                  fontWeight: '600',
                  fontFamily: sans,
                  fontSize: '12px',
                  cursor: resending ? 'not-allowed' : 'pointer',
                  textDecoration: 'underline',
                  textUnderlineOffset: '3px',
                }}
              >
                {resending ? 'Resending...' : 'Resend reset link'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setAuthView('forgot');
                  setAuthError('');
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  color: '#a1a1aa',
                  fontWeight: '500',
                  fontFamily: sans,
                  fontSize: '12px',
                  cursor: 'pointer',
                }}
              >
                Try another email
              </button>
            </div>
          </div>
        ) : authView === 'recovery' ? (
          /* ================================================================
             SET NEW PASSWORD SCREEN (FROM RECOVERY EMAIL LINK)
             ================================================================ */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
              <span
                style={{
                  width: '6px',
                  height: '6px',
                  borderRadius: '50%',
                  background: '#10b981',
                  boxShadow: '0 0 8px rgba(16, 185, 129, 0.85)',
                }}
              />
              <span style={{ fontFamily: mono, fontSize: '9.5px', fontWeight: '700', color: '#10b981', letterSpacing: '0.1em' }}>
                ACCESS // SET NEW PASSWORD
              </span>
            </div>

            <div>
              <h2 style={{ fontSize: '23px', fontWeight: '700', letterSpacing: '-0.035em', margin: '0 0 6px 0', color: '#ffffff', lineHeight: 1.15 }}>
                Choose a new password
              </h2>
              <p style={{ fontSize: '13.5px', color: '#a1a1aa', margin: 0, lineHeight: 1.55 }}>
                Enter your new password below to regain access to your 1ntegr workspace.
              </p>
            </div>

            <form style={{ display: 'flex', flexDirection: 'column', gap: '14px' }} onSubmit={handleUpdatePassword}>
              <div>
                <label className="auth-label">New Password</label>
                <div className="input-group">
                  <span className="input-icon">
                    <IconLock size={15} />
                  </span>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="auth-input"
                    required
                    minLength={6}
                  />
                </div>
              </div>

              <div>
                <label className="auth-label">Confirm New Password</label>
                <div className="input-group">
                  <span className="input-icon">
                    <IconLock size={15} />
                  </span>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="auth-input"
                    required
                    minLength={6}
                  />
                </div>
              </div>

              {authError && (
                <div style={{ fontFamily: mono, fontSize: '10.5px', color: '#fca5a5', background: 'rgba(127,29,29,0.22)', border: '1px solid rgba(248,113,113,0.35)', borderRadius: '6px', padding: '8px 10px' }}>
                  // {authError}
                </div>
              )}

              <button type="submit" disabled={submitting} className="auth-btn-primary" style={{ marginTop: '4px', opacity: submitting ? 0.7 : 1 }}>
                {submitting ? 'Updating Password...' : 'Update Password'}
                <IconArrowRight size={15} />
              </button>
            </form>
          </div>
        ) : authView === 'recovery-success' ? (
          /* ================================================================
             PASSWORD UPDATED SUCCESS SCREEN
             ================================================================ */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
              <span
                style={{
                  width: '6px',
                  height: '6px',
                  borderRadius: '50%',
                  background: '#10b981',
                  boxShadow: '0 0 8px rgba(16, 185, 129, 0.85)',
                }}
              />
              <span style={{ fontFamily: mono, fontSize: '9.5px', fontWeight: '700', color: '#10b981', letterSpacing: '0.1em' }}>
                ACCESS // CREDENTIALS UPDATED
              </span>
            </div>

            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '11px',
                background: 'rgba(2, 44, 22, 0.6)',
                border: '1px solid rgba(16, 185, 129, 0.45)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <IconShieldCheck size={22} />
            </div>

            <div>
              <h2 style={{ fontSize: '23px', fontWeight: '700', letterSpacing: '-0.035em', margin: '0 0 8px 0', color: '#ffffff', lineHeight: 1.15 }}>
                Password updated
              </h2>
              <p style={{ fontSize: '13.5px', color: '#a1a1aa', margin: 0, lineHeight: 1.6 }}>
                Your password has been reset securely. You can now continue directly into your 1ntegr workspace.
              </p>
            </div>

            <button type="button" onClick={completeAuth} className="auth-btn-primary">
              Enter 1ntegr Platform
              <IconArrowRight size={15} />
            </button>
          </div>
        ) : (
          /* ================================================================
             STANDARD SIGN IN / SIGN UP VIEW
             ================================================================ */
          <>
            {/* Monospace Eyebrow + Mode Toggle */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '22px' }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
                <span
                  style={{
                    width: '6px',
                    height: '6px',
                    borderRadius: '50%',
                    background: '#10b981',
                    boxShadow: '0 0 8px rgba(16, 185, 129, 0.8)',
                  }}
                />
                <span style={{ fontFamily: mono, fontSize: '9.5px', fontWeight: '700', color: '#a1a1aa', letterSpacing: '0.1em' }}>
                  {isLogin ? 'ACCESS // SIGN IN' : 'ACCESS // REGISTER'}
                </span>
              </div>

              <div
                style={{
                  display: 'inline-flex',
                  background: '#000000',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: '6px',
                  padding: '2px',
                  gap: '2px',
                }}
              >
                {[
                  { label: 'Sign in', val: true },
                  { label: 'Sign up', val: false },
                ].map((tab) => (
                  <button
                    key={tab.label}
                    type="button"
                    onClick={() => {
                      setIsLogin(tab.val);
                      setAuthError('');
                    }}
                    style={{
                      border: 'none',
                      borderRadius: '4px',
                      padding: '4px 9px',
                      fontSize: '10px',
                      fontFamily: mono,
                      fontWeight: '700',
                      cursor: 'pointer',
                      background: isLogin === tab.val ? '#ffffff' : 'transparent',
                      color: isLogin === tab.val ? '#000000' : '#71717a',
                      transition: 'all 0.16s ease',
                    }}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Title & Subtitle */}
            <h2
              style={{
                fontSize: '24px',
                fontWeight: '700',
                letterSpacing: '-0.035em',
                margin: '0 0 6px 0',
                color: '#ffffff',
                lineHeight: 1.15,
              }}
            >
              {isLogin ? 'Welcome back' : 'Create your workspace'}
            </h2>
            <p style={{ fontSize: '13.5px', color: '#a1a1aa', margin: '0 0 24px 0', lineHeight: 1.55 }}>
              {isLogin
                ? 'Authenticate to unlock live street telemetry and briefs.'
                : 'Start reading real-time corridor cashflow and buyers.'}
            </p>

            {/* SSO Buttons */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '22px' }}>
              <button type="button" disabled={submitting} onClick={() => handleOAuth('google')} className="auth-btn-secondary">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                </svg>
                Google
              </button>

              <button type="button" disabled={submitting} onClick={() => handleOAuth('github')} className="auth-btn-secondary">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M12 2C6.477 2 2 6.477 2 12c0 4.42 2.865 8.166 6.839 9.489.5.092.682-.217.682-.482 0-.237-.008-.866-.013-1.7-2.782.603-3.369-1.34-3.369-1.34-.454-1.156-1.11-1.462-1.11-1.462-.908-.62.069-.608.069-.608 1.003.07 1.531 1.03 1.531 1.03.892 1.529 2.341 1.087 2.91.831.092-.646.35-1.086.636-1.336-2.22-.253-4.555-1.11-4.555-4.943 0-1.091.39-1.984 1.029-2.683-.103-.253-.446-1.27.098-2.647 0 0 .84-.269 2.75 1.025A9.578 9.578 0 0112 6.836c.85.004 1.705.114 2.504.336 1.909-1.294 2.747-1.025 2.747-1.025.546 1.379.203 2.394.1 2.647.64.699 1.028 1.592 1.028 2.683 0 3.842-2.339 4.687-4.566 4.935.359.309.678.919.678 1.852 0 1.336-.012 2.415-.012 2.743 0 .267.18.578.688.48C19.138 20.161 22 16.416 22 12c0-5.523-4.477-10-10-10z" />
                </svg>
                GitHub
              </button>
            </div>

            {/* Hairline Divider */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '22px' }}>
              <div style={{ flex: 1, height: '1px', background: 'rgba(255,255,255,0.08)' }} />
              <span style={{ fontSize: '10px', color: '#71717a', fontFamily: mono, textTransform: 'uppercase', letterSpacing: '0.09em' }}>
                Or continue with email
              </span>
              <div style={{ flex: 1, height: '1px', background: 'rgba(255,255,255,0.08)' }} />
            </div>

            {/* Auth Form */}
            <form style={{ display: 'flex', flexDirection: 'column', gap: '14px' }} onSubmit={handleEmailSubmit}>
              {!isLogin && (
                <div>
                  <label className="auth-label">Name</label>
                  <div className="input-group">
                    <span className="input-icon">
                      <IconWorkspace size={15} />
                    </span>
                    <input
                      type="text"
                      value={workspaceName}
                      onChange={(e) => setWorkspaceName(e.target.value)}
                      placeholder="Acme Operations"
                      className="auth-input"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="auth-label">Email Address</label>
                <div className="input-group">
                  <span className="input-icon">
                    <IconMail size={15} />
                  </span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="auth-input"
                    required
                  />
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <label className="auth-label" style={{ marginBottom: 0 }}>Password</label>
                  {isLogin && (
                    <button
                      type="button"
                      onClick={() => {
                        setAuthError('');
                        setAuthView('forgot');
                      }}
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        color: '#10b981',
                        fontSize: '11px',
                        fontWeight: '600',
                        fontFamily: sans,
                        cursor: 'pointer',
                      }}
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="input-group">
                  <span className="input-icon">
                    <IconLock size={15} />
                  </span>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="auth-input"
                    required
                    minLength={6}
                  />
                </div>
              </div>

              {authError && (
                <div style={{ fontFamily: mono, fontSize: '10.5px', color: '#fca5a5', background: 'rgba(127,29,29,0.22)', border: '1px solid rgba(248,113,113,0.35)', borderRadius: '6px', padding: '8px 10px' }}>
                  // {authError}
                </div>
              )}

              <button type="submit" disabled={submitting} className="auth-btn-primary" style={{ marginTop: '10px', opacity: submitting ? 0.7 : 1 }}>
                {submitting ? 'Authenticating...' : isLogin ? 'Enter 1ntegr Platform' : 'Create Account'}
                <IconArrowRight size={15} />
              </button>
            </form>

            {/* Bottom Mode Switcher */}
            <div
              style={{
                textAlign: 'center',
                marginTop: '22px',
                paddingTop: '18px',
                borderTop: '1px solid rgba(255,255,255,0.06)',
                fontSize: '12.5px',
                color: '#a1a1aa',
              }}
            >
              {isLogin ? "Don't have an account? " : 'Already have an account? '}
              <button
                type="button"
                onClick={() => {
                  setIsLogin(!isLogin);
                  setAuthError('');
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  color: '#ffffff',
                  fontWeight: '600',
                  fontFamily: sans,
                  fontSize: '12.5px',
                  cursor: 'pointer',
                  textDecoration: 'underline',
                  textUnderlineOffset: '3px',
                }}
              >
                {isLogin ? 'Sign up' : 'Sign in'}
              </button>
            </div>
          </>
        )}
        <div
          style={{
            marginTop: '18px',
            paddingTop: '14px',
            borderTop: '1px solid rgba(255,255,255,0.08)',
            textAlign: 'center',
            fontSize: '11.5px',
            color: '#71717a',
          }}
        >
          Need help? Reach the <span style={{ color: '#d4d4d8', fontWeight: '600' }}>1ntegr</span> support team at{' '}
          <a
            href="mailto:support@1ntegr.app"
            style={{ color: '#10b981', textDecoration: 'underline', textUnderlineOffset: '3px' }}
          >
            support@1ntegr.app
          </a>
          .
        </div>
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&display=swap');

        @keyframes fadeInUp {
          from { opacity: 0; transform: translateY(14px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .auth-brand-btn:hover {
          border-color: rgba(255, 255, 255, 0.28) !important;
        }

        .auth-label {
          display: block;
          font-family: ${mono};
          font-size: 9.5px;
          font-weight: 600;
          color: #a1a1aa;
          text-transform: uppercase;
          letter-spacing: 0.08em;
          margin-bottom: 6px;
        }

        .auth-btn-secondary {
          width: 100%;
          background: #0a0c0b;
          border: 1px solid rgba(255, 255, 255, 0.12);
          color: #f4f4f5;
          padding: 10px 12px;
          border-radius: 8px;
          font-size: 13px;
          font-weight: 600;
          font-family: ${sans};
          cursor: pointer;
          display: flex;
          justify-content: center;
          align-items: center;
          gap: 9px;
          transition: all 0.18s ease;
        }
        .auth-btn-secondary:hover {
          background: rgba(255, 255, 255, 0.06);
          border-color: rgba(255, 255, 255, 0.26);
          color: #ffffff;
        }

        .input-group {
          position: relative;
          width: 100%;
        }
        .input-icon {
          position: absolute;
          left: 13px;
          top: 50%;
          transform: translateY(-50%);
          display: flex;
          align-items: center;
          color: #71717a;
          pointer-events: none;
          transition: color 0.18s ease;
        }

        .auth-input {
          width: 100%;
          background: #000000;
          border: 1px solid rgba(255, 255, 255, 0.12);
          color: #ffffff;
          padding: 11px 14px 11px 40px;
          border-radius: 8px;
          font-size: 13.5px;
          font-family: ${sans};
          outline: none;
          transition: border-color 0.18s ease, box-shadow 0.18s ease;
          box-sizing: border-box;
        }
        .auth-otp-input {
          padding: 12px 14px;
          font-family: ${mono};
          font-size: 20px;
          font-weight: 700;
          letter-spacing: 0.35em;
          text-align: center;
        }
        .auth-input::placeholder {
          color: #52525b;
        }
        .auth-input:focus {
          border-color: rgba(16, 185, 129, 0.65);
          box-shadow: 0 0 0 1px rgba(16, 185, 129, 0.18);
        }

        .auth-btn-primary {
          width: 100%;
          background: #ffffff;
          color: #000000;
          border: none;
          padding: 12px 16px;
          border-radius: 8px;
          font-size: 13.5px;
          font-weight: 700;
          font-family: ${sans};
          letter-spacing: -0.01em;
          cursor: pointer;
          display: flex;
          justify-content: center;
          align-items: center;
          gap: 8px;
          transition: background 0.18s ease, transform 0.18s ease;
        }
        .auth-btn-primary:hover {
          background: #e4e4e7;
          transform: translateY(-1px);
        }

        @media (max-width: 768px) {
          .auth-page-root {
            min-height: 100dvh !important;
            padding: 72px 16px 24px 16px !important;
            align-items: flex-start !important;
            overflow-y: auto !important;
          }
          .auth-brand-btn {
            top: 14px !important;
            left: 16px !important;
          }
          .auth-card-shell {
            padding: 24px 18px !important;
            margin: auto 0 !important;
          }
          .auth-input {
            font-size: 16px !important;
          }
          .auth-otp-input {
            font-size: 20px !important;
          }
        }
      `}</style>
    </div>
  );
}