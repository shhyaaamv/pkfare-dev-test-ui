import type { IconProps } from './types';

export function SearchIcon({ size = 24, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true" focusable="false">
      <circle cx="11" cy="11" r="7"/><path d="M20.5 20.5L16 16"/>
    </svg>
  );
}
