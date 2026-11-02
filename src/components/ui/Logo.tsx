import type { CSSProperties } from 'react';

export interface LogoProps {
  size?: number;
  showWordmark?: boolean;
  className?: string;
}

/** Plane mark + "PKFARE × Verteil" wordmark. Colors come from theme tokens. */
export function Logo({ size = 32, showWordmark = true, className }: LogoProps) {
  const style: CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: '0.6rem', color: 'var(--text)' };
  return (
    <span className={className} style={style} aria-label="PKFARE × Verteil">
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="8" fill="#14161b"/>
        <rect x=".5" y=".5" width="31" height="31" rx="7.5" fill="none" stroke="var(--accent)" strokeOpacity=".35"/>
        <path d="M6 21L12 7h4l-6 14z" fill="var(--accent)"/>
        <path d="M14 21L20 7h4l-6 14z" fill="var(--accent)" fillOpacity=".55"/>
        <rect x="21" y="23.5" width="6" height="2.4" rx=".6" fill="#9aa3b2"/>
      </svg>
      {showWordmark && (
        <span style={{ fontWeight: 700, letterSpacing: '-0.01em', fontSize: size * 0.5 }}>
          PKFARE <span style={{ color: 'var(--accent)' }}>×</span> Verteil
        </span>
      )}
    </span>
  );
}

export default Logo;
