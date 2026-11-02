import { useEffect, useRef, useState, type ReactNode } from 'react';
import s from './ui.module.css';

/** trigger receives toggle/open state; content renders in a dropdown panel that closes on outside click. */
export function Popover({ trigger, children }: { trigger: (p: { open: boolean; toggle: () => void }) => ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', h);
    document.addEventListener('keydown', k);
    return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', k); };
  }, [open]);
  return (
    <div className={s.popWrap} ref={ref}>
      {trigger({ open, toggle: () => setOpen((o) => !o) })}
      {open && <div className={s.pop}>{children}</div>}
    </div>
  );
}
