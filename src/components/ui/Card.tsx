import type { HTMLAttributes } from 'react';
import s from './ui.module.css';

export function Card({ interactive, className = '', ...rest }: HTMLAttributes<HTMLDivElement> & { interactive?: boolean }) {
  return <div {...rest} className={`${s.card} ${interactive ? s.interactive : ''} ${className}`} />;
}
