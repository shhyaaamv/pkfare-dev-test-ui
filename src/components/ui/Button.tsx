import type { ButtonHTMLAttributes } from 'react';
import s from './ui.module.css';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> { variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; size?: 'sm' | 'md' }
export function Button({ variant = 'primary', size = 'md', className = '', ...rest }: ButtonProps) {
  return <button {...rest} className={`${s.btn} ${s[variant]} ${size === 'sm' ? s.sm : ''} ${className}`} />;
}
