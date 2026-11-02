import type { IconProps } from './types';

export function SeatIcon({ size = 24, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true" focusable="false">
      <path d="M7 3h4a2 2 0 0 1 2 2l1 8h4a2 2 0 0 1 2 2v1H8a3 3 0 0 1-3-3V5a2 2 0 0 1 2-2z"/><path d="M8 21h12"/>
    </svg>
  );
}
