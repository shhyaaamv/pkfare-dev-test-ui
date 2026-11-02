import type { IconProps } from './types';

export function CodeIcon({ size = 24, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true" focusable="false">
      <path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/>
    </svg>
  );
}
