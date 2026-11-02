import type { IconProps } from './types';

export function PlaneTakeoffIcon({ size = 24, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true" focusable="false">
      <path d="M2 21h20"/><path d="M3 12.5l3.5-1.2 4 2.2 7-3.2a2 2 0 0 1 1.7 3.6L8 17.5z" transform="translate(0 -1)"/><path d="M5 9l-1-3"/>
    </svg>
  );
}
