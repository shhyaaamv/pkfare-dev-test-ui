import type { IconProps } from './types';

export function SwapIcon({ size = 24, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true" focusable="false">
      <path d="M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>
    </svg>
  );
}
