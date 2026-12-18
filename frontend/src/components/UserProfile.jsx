import React, { useState, useEffect } from 'react';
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
  if (em) return em.split('@')[0].slice(0, 2).toUpperCase();
  return '--';
};

export default function UserProfile({ navExpanded, setActivePage }) {
  const [isHovered, setIsHovered] = useState(false);
  const [userInfo, setUserInfo] = useState({ name: '', email: '', loaded: false });

  useEffect(() => {
    let mounted = true;

    const applyUser = (user) => {
      if (!mounted) return;
      if (!user) {
        setUserInfo({ name: '', email: '', loaded: true });
        return;
      }
      setUserInfo({
        name: extractProfileName(user),
        email: String(user.email || '').trim(),
        loaded: true,
      });
    };

    if (!supabase) {
      setUserInfo({ name: '', email: '', loaded: true });
      return undefined;
    }

    supabase.auth.getSession().then(({ data }) => {
      if (data?.session?.user) applyUser(data.session.user);
    }).catch(() => {});

    supabase.auth.getUser().then(({ data }) => {
      applyUser(data?.user || null);
    }).catch(() => {
      if (mounted) setUserInfo((prev) => ({ ...prev, loaded: true }));
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      applyUser(session?.user || null);
    });

    return () => {
      mounted = false;
      authListener?.subscription?.unsubscribe();
    };
  }, []);

  const displayName = userInfo.name || (userInfo.loaded ? 'Account' : '...');
  const displayEmail = userInfo.email || '';
  const initials = userInfo.name || userInfo.email ? getInitials(userInfo.name, userInfo.email) : '--';

  return (
    <div
      onClick={() => setActivePage('Settings')}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      title={!navExpanded ? `${displayName} · Account Settings` : undefined}
      style={{
        display: 'flex',
        alignItems: 'center',
        padding: navExpanded ? '8px 10px' : '4px',
        margin: navExpanded ? '0 12px' : '0 auto',
        borderRadius: '8px',
        background: isHovered ? 'rgba(255, 255, 255, 0.05)' : 'transparent',
        border: isHovered ? '1px solid rgba(255, 255, 255, 0.12)' : '1px solid transparent',
        cursor: 'pointer',
        transition: 'all 0.18s ease',
        width: navExpanded ? 'auto' : '40px',
        justifyContent: navExpanded ? 'space-between' : 'center',
        boxSizing: 'border-box',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', minWidth: 0 }}>
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <div
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '7px',
              background: '#0b0e0d',
              border: isHovered ? '1px solid rgba(255, 255, 255, 0.3)' : '1px solid rgba(255, 255, 255, 0.16)',
              color: '#ffffff',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              fontWeight: '700',
              fontSize: '11px',
              letterSpacing: '0.04em',
              fontFamily: mono,
              transition: 'border-color 0.18s ease',
            }}
          >
            {initials}
          </div>
          {/* Refined Live Presence Indicator */}
          <div
            style={{
              position: 'absolute',
              bottom: '-2px',
              right: '-2px',
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              background: '#10b981',
              border: '2px solid #000000',
              boxShadow: '0 0 6px rgba(16, 185, 129, 0.6)',
            }}
          />
        </div>

        {navExpanded && (
          <div style={{ marginLeft: '11px', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <span
              style={{
                fontSize: '13px',
                fontWeight: '600',
                color: '#ffffff',
                fontFamily: sans,
                letterSpacing: '-0.015em',
                whiteSpace: 'nowrap',
                textOverflow: 'ellipsis',
                overflow: 'hidden',
                lineHeight: 1.25,
              }}
            >
              {displayName}
            </span>
            <span
              style={{
                fontSize: '10.5px',
                color: '#71717a',
                fontFamily: mono,
                whiteSpace: 'nowrap',
                textOverflow: 'ellipsis',
                overflow: 'hidden',
                marginTop: '2px',
              }}
            >
              {displayEmail}
            </span>
          </div>
        )}
      </div>

      {navExpanded && (
        <svg
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke={isHovered ? '#ffffff' : '#52525b'}
          strokeWidth="1.8"
          strokeLinecap="square"
          style={{ flexShrink: 0, marginLeft: '8px', transition: 'stroke 0.18s ease' }}
        >
          <polyline points="9 18 15 12 9 6" />
        </svg>
      )}
    </div>
  );
}
