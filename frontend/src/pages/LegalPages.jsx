import React, { useEffect, useRef } from 'react';

const sans = "'Inter', 'SF Pro Display', -apple-system, BlinkMacSystemFont, sans-serif";
const mono = "'JetBrains Mono', 'Geist Mono', ui-monospace, SFMono-Regular, monospace";

export default function LegalPages({ page = 'privacy', onNavigate }) {
  const scrollRef = useRef(null);
  const isPrivacy = page !== 'terms';

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
    document.title = isPrivacy ? 'Privacy Policy — 1ntegr' : 'Terms of Service — 1ntegr';
  }, [isPrivacy]);

  const sectionCard = {
    background: '#050706',
    border: '1px solid rgba(255,255,255,0.08)',
    borderRadius: '12px',
    padding: '22px 24px',
    marginBottom: '16px',
  };

  const h2Style = {
    fontSize: '16px',
    fontWeight: '700',
    color: '#ffffff',
    letterSpacing: '-0.02em',
    margin: '0 0 10px 0',
  };

  const pStyle = {
    fontSize: '13.5px',
    color: '#a1a1aa',
    lineHeight: '1.68',
    margin: '0 0 10px 0',
  };

  const ulStyle = {
    margin: '8px 0 0 0',
    paddingLeft: '20px',
    color: '#d4d4d8',
    fontSize: '13.5px',
    lineHeight: '1.7',
  };

  return (
    <div
      ref={scrollRef}
      style={{
        width: '100%',
        height: '100%',
        overflowY: 'auto',
        background: '#000000',
        color: '#ffffff',
        fontFamily: sans,
      }}
    >
      {/* Top Navigation */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 30,
          background: 'rgba(0,0,0,0.88)',
          backdropFilter: 'blur(12px)',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
          padding: '14px 5vw',
        }}
      >
        <div
          style={{
            maxWidth: '860px',
            margin: '0 auto',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            flexWrap: 'wrap',
          }}
        >
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('landing');
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '9px',
              textDecoration: 'none',
              color: '#ffffff',
              fontWeight: '700',
              fontSize: '16px',
              letterSpacing: '-0.03em',
            }}
          >
            <span
              style={{
                width: '24px',
                height: '24px',
                borderRadius: '6px',
                border: '1px solid rgba(16,185,129,0.45)',
                background: '#06140f',
                color: '#10b981',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: mono,
                fontSize: '12px',
                fontWeight: '700',
              }}
            >
              1
            </span>
            <span>1ntegr</span>
          </a>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <a
              href="/privacy"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('privacy');
              }}
              style={{
                padding: '6px 12px',
                borderRadius: '7px',
                fontSize: '12px',
                fontWeight: '600',
                textDecoration: 'none',
                background: isPrivacy ? 'rgba(16,185,129,0.14)' : 'transparent',
                border: isPrivacy ? '1px solid rgba(16,185,129,0.45)' : '1px solid rgba(255,255,255,0.1)',
                color: isPrivacy ? '#10b981' : '#a1a1aa',
              }}
            >
              Privacy Policy
            </a>
            <a
              href="/terms"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('terms');
              }}
              style={{
                padding: '6px 12px',
                borderRadius: '7px',
                fontSize: '12px',
                fontWeight: '600',
                textDecoration: 'none',
                background: !isPrivacy ? 'rgba(16,185,129,0.14)' : 'transparent',
                border: !isPrivacy ? '1px solid rgba(16,185,129,0.45)' : '1px solid rgba(255,255,255,0.1)',
                color: !isPrivacy ? '#10b981' : '#a1a1aa',
              }}
            >
              Terms of Service
            </a>
            <button
              type="button"
              onClick={() => onNavigate('landing')}
              style={{
                padding: '6px 12px',
                borderRadius: '7px',
                fontSize: '12px',
                fontWeight: '600',
                background: '#ffffff',
                color: '#000000',
                border: 'none',
                cursor: 'pointer',
              }}
            >
              Back to Home
            </button>
          </div>
        </div>
      </header>

      {/* Content */}
      <main style={{ maxWidth: '860px', margin: '0 auto', padding: '44px 5vw 72px' }}>
        <div
          style={{
            fontFamily: mono,
            fontSize: '10px',
            color: '#10b981',
            letterSpacing: '0.1em',
            fontWeight: '700',
            textTransform: 'uppercase',
            marginBottom: '10px',
          }}
        >
          1NTEGR // LEGAL &amp; DATA GOVERNANCE
        </div>

        <h1 style={{ fontSize: '30px', fontWeight: '700', letterSpacing: '-0.03em', margin: '0 0 8px 0' }}>
          {isPrivacy ? 'Privacy Policy' : 'Terms of Service'}
        </h1>
        <p style={{ fontFamily: mono, fontSize: '11.5px', color: '#71717a', margin: '0 0 28px 0' }}>
          Effective Date: December 14, 2026 · Application: 1ntegr (https://1ntegr.app)
        </p>

        {isPrivacy ? (
          <>
            <div style={sectionCard}>
              <h2 style={h2Style}>1. Overview &amp; Scope</h2>
              <p style={{ ...pStyle, marginBottom: 0 }}>
                <strong>1ntegr</strong> (&ldquo;1ntegr&rdquo;, &ldquo;we&rdquo;, &ldquo;our&rdquo;, or &ldquo;us&rdquo;) operates the physical commercial intelligence platform and APIs accessible at{' '}
                <a href="https://1ntegr.app" style={{ color: '#10b981' }}>https://1ntegr.app</a>. This Privacy Policy explains how we collect, use, store, protect, and delete information when you create an account, sign in with Google OAuth, or use 1ntegr services.
              </p>
            </div>

            <div style={sectionCard}>
              <h2 style={h2Style}>2. Information We Collect (Including Google User Data)</h2>
              <p style={pStyle}>
                We collect only the minimum personal information required to authenticate your identity, operate your workspace, and deliver transactional account communications:
              </p>
              <ul style={ulStyle}>
                <li>
                  <strong>Google OAuth Sign-In Data:</strong> When you choose &ldquo;Continue with Google&rdquo;, we request only standard OpenID Connect basic profile scopes (<code>openid</code>, <code>email</code>, and <code>profile</code>). Specifically, we receive your <strong>email address</strong>, <strong>full/display name</strong>, <strong>profile avatar URL</strong>, and <strong>Google account identifier</strong>.
                </li>
                <li>
                  <strong>Direct Account Registration Data:</strong> If you sign up with email and password, we collect your email address, chosen display name, and encrypted authentication credentials managed via Supabase Auth.
                </li>
                <li>
                  <strong>Workspace &amp; API Usage Telemetry:</strong> Corridor queries, saved scan history, API key metadata, and subscription billing status required to provide workspace continuity and enforce rate limits.
                </li>
                <li>
                  <strong>Support Communications:</strong> Messages and contact metadata when you email{' '}
                  <a href="mailto:support@1ntegr.app" style={{ color: '#10b981' }}>support@1ntegr.app</a>.
                </li>
              </ul>
            </div>

            <div style={sectionCard}>
              <h2 style={h2Style}>3. How We Use Collected Information</h2>
              <p style={pStyle}>
                Your information—including any Google user data obtained via Google OAuth—is used strictly for the following purposes:
              </p>
              <ul style={ulStyle}>
                <li>Authenticating your account, maintaining secure sessions, and enforcing optional two-factor authentication (TOTP 2FA).</li>
                <li>Personalizing your 1ntegr workspace interface (such as greeting you by name and syncing your scan history).</li>
                <li>Sending essential transactional emails (email verification, welcome onboarding, password reset, and security alerts) from <code>noreply@1ntegr.app</code>.</li>
                <li>Processing subscription billing and responding to technical support inquiries via <code>support@1ntegr.app</code>.</li>
              </ul>
            </div>

            <div style={sectionCard}>
              <h2 style={h2Style}>4. Google API Services User Data Policy &amp; Non-Disclosure</h2>
              <p style={pStyle}>
                1ntegr&rsquo;s use and transfer of information received from Google APIs strictly adheres to the{' '}
                <strong>Google API Services User Data Policy</strong>, including the Limited Use requirements:
              </p>
              <ul style={ulStyle}>
                <li>We <strong>never sell, rent, or trade</strong> your personal data or Google user data to third parties or data brokers.</li>
                <li>We <strong>never use</strong> Google user data for targeted advertising, marketing profiling, or training third-party AI/ML models.</li>
                <li>We share data solely with vetted infrastructure subprocessors strictly necessary to run 1ntegr (Supabase for authentication/database hosting, Resend for transactional email delivery, Vercel and Microsoft Azure for cloud hosting, and Paystack/Flutterwave for payment processing when you initiate a subscription).</li>
              </ul>
            </div>

            <div style={sectionCard}>
              <h2 style={h2Style}>5. Data Storage, Security &amp; Retention</h2>
              <p style={pStyle}>
                All data transmitted between your browser, <code>1ntegr.app</code>, and <code>api.1ntegr.app</code> is encrypted in transit using TLS/HTTPS. Database records and authentication tokens are encrypted at rest and protected by row-level access controls.
              </p>
              <p style={{ ...pStyle, marginBottom: 0 }}>
                We retain your account profile and workspace records only while your 1ntegr account remains active. Upon account deletion, associated personal records are purged from active systems within 30 days, except where retention is required by applicable financial or legal obligations.
              </p>
            </div>

            <div style={sectionCard}>
              <h2 style={h2Style}>6. Your Rights, Revoking Access &amp; Data Deletion</h2>
              <p style={pStyle}>
                You have the right to access, export, correct, or permanently delete your 1ntegr account data at any time:
              </p>
              <ul style={ulStyle}>
                <li>
                  <strong>Revoke Google Access:</strong> You can revoke 1ntegr&rsquo;s access to your Google account at any time via your{' '}
                  <a href="https://myaccount.google.com/permissions" target="_blank" rel="noreferrer" style={{ color: '#10b981' }}>
                    Google Account Permissions
                  </a>{' '}
                  settings.
                </li>
                <li>
                  <strong>Request Account &amp; Data Deletion:</strong> Email{' '}
                  <a href="mailto:support@1ntegr.app" style={{ color: '#10b981' }}>support@1ntegr.app</a> from your registered email address with the subject line <em>&ldquo;Account Deletion Request&rdquo;</em>, and we will permanently delete your account and associated personal data.
                </li>
              </ul>
            </div>

            <div style={sectionCard}>
              <h2 style={h2Style}>7. Contact Information</h2>
              <p style={{ ...pStyle, marginBottom: 0 }}>
                For privacy questions, compliance inquiries, or data requests, contact the <strong>1ntegr</strong> team at{' '}
                <a href="mailto:support@1ntegr.app" style={{ color: '#10b981' }}>support@1ntegr.app</a>.
              </p>
            </div>
          </>
        ) : (
          <>
            <div style={sectionCard}>
              <h2 style={h2Style}>1. Acceptance of Terms</h2>
              <p style={{ ...pStyle, marginBottom: 0 }}>
                By accessing or using <strong>1ntegr</strong> (<a href="https://1ntegr.app" style={{ color: '#10b981' }}>https://1ntegr.app</a>) and its associated APIs, you agree to be bound by these Terms of Service and our{' '}
                <a
                  href="/privacy"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('privacy');
                  }}
                  style={{ color: '#10b981' }}
                >
                  Privacy Policy
                </a>
                .
              </p>
            </div>

            <div style={sectionCard}>
              <h2 style={h2Style}>2. Service Description &amp; Accounts</h2>
              <p style={{ ...pStyle, marginBottom: 0 }}>
                1ntegr provides real-time spatial and physical commercial intelligence, corridor telemetry, and Living Citations. You are responsible for maintaining the confidentiality of your account credentials and API keys and for all activity conducted under your account.
              </p>
            </div>

            <div style={sectionCard}>
              <h2 style={h2Style}>3. Acceptable Use</h2>
              <p style={pStyle}>You agree not to:</p>
              <ul style={ulStyle}>
                <li>Attempt to bypass authentication, rate limits, or security controls on <code>1ntegr.app</code> or <code>api.1ntegr.app</code>.</li>
                <li>Resell, scrape, or redistribute raw API telemetry in violation of your active plan tier.</li>
                <li>Use the platform for unlawful surveillance or any activity violating applicable local or international laws.</li>
              </ul>
            </div>

            <div style={sectionCard}>
              <h2 style={h2Style}>4. Subscriptions, API Access &amp; Availability</h2>
              <p style={{ ...pStyle, marginBottom: 0 }}>
                Paid workspace and API plans are billed according to the tier selected in your workspace. We strive for continuous uptime across our telemetry pipelines and may update models, endpoints, or data sources to improve accuracy and reliability.
              </p>
            </div>

            <div style={sectionCard}>
              <h2 style={h2Style}>5. Disclaimer &amp; Limitation of Liability</h2>
              <p style={{ ...pStyle, marginBottom: 0 }}>
                1ntegr intelligence outputs and Living Citations are provided &ldquo;as is&rdquo; for informational and analytical decision support. Users should independently verify critical field, investment, or operational decisions. To the maximum extent permitted by law, 1ntegr shall not be liable for indirect or consequential damages arising from use of the service.
              </p>
            </div>

            <div style={sectionCard}>
              <h2 style={h2Style}>6. Contact</h2>
              <p style={{ ...pStyle, marginBottom: 0 }}>
                Questions regarding these Terms may be directed to{' '}
                <a href="mailto:support@1ntegr.app" style={{ color: '#10b981' }}>support@1ntegr.app</a>.
              </p>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
