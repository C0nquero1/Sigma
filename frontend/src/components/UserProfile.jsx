import React, { useState } from 'react';

const sans = "'Inter', 'SF Pro Display', -apple-system, BlinkMacSystemFont, sans-serif";
const mono = "'JetBrains Mono', 'Geist Mono', ui-monospace, SFMono-Regular, monospace";

export default function UserProfile({ navExpanded, setActivePage }) {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <div
      onClick={() => setActivePage('Settings')}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      title={!navExpanded ? 'Founder · Account Settings' : undefined}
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
            FD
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
                lineHeight: 1.25,
              }}
            >
              Founder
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
              admin@streetai.io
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