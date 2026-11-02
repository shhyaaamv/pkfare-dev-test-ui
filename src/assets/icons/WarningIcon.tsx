import type { IconProps } from './types';

export function WarningIcon({ size = 24, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true" focusable="false">
      <path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.01"/>
    </svg>
  );
}
