import type { IconProps } from './types';

export function DownloadIcon({ size = 24, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true" focusable="false">
      <path d="M12 3v12M7 11l5 5 5-5M4 20h16"/>
    </svg>
  );
}
