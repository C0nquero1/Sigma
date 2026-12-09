import React, { useId } from 'react';

export default function BrandMark({ size = 20 }) {
  const uid = useId().replace(/:/g, '');

  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-topFold`} x1="4.0" y1="9.5" x2="12.1" y2="5.4" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#a7f3d0" />
          <stop offset="38%" stopColor="#34d399" />
          <stop offset="72%" stopColor="#10b981" />
          <stop offset="100%" stopColor="#022c22" />
        </linearGradient>
        <linearGradient id={`${uid}-botFold`} x1="17.2" y1="26.0" x2="27.6" y2="24.4" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#022c22" />
          <stop offset="28%" stopColor="#059669" />
          <stop offset="68%" stopColor="#10b981" />
          <stop offset="100%" stopColor="#a7f3d0" />
        </linearGradient>
        <linearGradient id={`${uid}-bladeL`} x1="12.1" y1="1.4" x2="15.9" y2="30.6" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="72%" stopColor="#f4f4f5" />
          <stop offset="100%" stopColor="#d4d4d8" />
        </linearGradient>
        <linearGradient id={`${uid}-bladeR`} x1="15.9" y1="3.6" x2="19.7" y2="26.2" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#f4f4f5" />
          <stop offset="62%" stopColor="#d4d4d8" />
          <stop offset="100%" stopColor="#9ca3af" />
        </linearGradient>
      </defs>

      {/* Upper-Left 45° Emerald Glass Fold */}
      <path d="M 4.0 9.5 L 12.1 1.4 V 7.6 L 7.1 12.6 Z" fill={`url(#${uid}-topFold)`} />

      {/* Lower-Right Counter-Folded Emerald Integral Wing */}
      <path d="M 19.7 19.8 L 27.6 24.4 L 17.6 30.6 H 12.1 L 19.7 26.2 Z" fill={`url(#${uid}-botFold)`} />

      {/* Bold Dual-Facet Titanium Monolith Blade */}
      <path d="M 12.1 1.4 L 15.9 3.6 V 28.4 L 12.1 30.6 Z" fill={`url(#${uid}-bladeL)`} />
      <path d="M 15.9 3.6 L 19.7 5.8 V 26.2 L 15.9 28.4 Z" fill={`url(#${uid}-bladeR)`} />

      {/* Crisp Specular Edge & Ridge Catchlights */}
      <path d="M 4.0 9.5 L 12.1 1.4 L 19.7 5.8" stroke="#ffffff" strokeWidth="0.8" strokeOpacity="0.9" />
      <path d="M 15.9 3.6 V 28.4" stroke="#ffffff" strokeWidth="0.65" strokeOpacity="0.55" />
      <path d="M 19.7 19.8 L 27.6 24.4" stroke="#a7f3d0" strokeWidth="0.75" strokeOpacity="0.88" />
    </svg>
  );
}