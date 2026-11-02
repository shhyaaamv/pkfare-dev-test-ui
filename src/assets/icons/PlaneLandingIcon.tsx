import type { IconProps } from './types';

export function PlaneLandingIcon({ size = 24, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true" focusable="false">
      <path d="M2 21h20"/><path d="M3 7l3 1 3.5 3 7.5 2a2 2 0 0 1-1 3.8L5 14.5z" transform="translate(0 -2)"/>
    </svg>
  );
}
