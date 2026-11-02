import type { IconProps } from './types';

/** Passenger type (PTC) glyph: 0 adult, 1 child, 2 infant. */
export function PaxTypeIcon({ type, size = 24, className }: IconProps & { type: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true" focusable="false">
      {type === 2 ? <>
        {/* infant: round head with a curl, swaddle */}
        <circle cx="12" cy="8" r="4.5"/><path d="M12 3.5c1.2 0 1.6 1.2.8 1.8"/><path d="M10.3 8.6h.01M13.7 8.6h.01"/><path d="M6.5 21c0-3.6 2.4-6 5.5-6s5.5 2.4 5.5 6z"/>
      </> : type === 1 ? <>
        {/* child: smaller figure */}
        <circle cx="12" cy="7.5" r="3"/><path d="M7.5 20.5c.3-4 2.1-6.5 4.5-6.5s4.2 2.5 4.5 6.5"/>
      </> : <>
        {/* adult */}
        <circle cx="12" cy="6.5" r="3.5"/><path d="M5 21c.5-5 3.2-8 7-8s6.5 3 7 8"/>
      </>}
    </svg>
  );
}
