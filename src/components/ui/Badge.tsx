import type { ReactNode } from 'react';
import s from './ui.module.css';
export type BadgeTone = 'neutral' | 'success' | 'warning' | 'error' | 'info';
export const Badge = ({ tone = 'neutral', children }: { tone?: BadgeTone; children: ReactNode }) =>
  <span className={`${s.badge} ${tone === 'neutral' ? '' : s[tone]}`}>{children}</span>;
