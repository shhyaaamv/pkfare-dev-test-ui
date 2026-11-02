import type { IconProps } from './types';

export function SortIcon({ size = 24, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true" focusable="false">
      <path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4"/>
    </svg>
  );
}
