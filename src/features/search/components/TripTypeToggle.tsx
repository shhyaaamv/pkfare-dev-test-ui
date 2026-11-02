import { motion } from 'framer-motion';
import s from './search.module.css';

const OPTS = [{ v: '1', l: 'One way' }, { v: '2', l: 'Round trip' }] as const;

export function TripTypeToggle({ value, onChange }: { value: '1' | '2'; onChange: (v: '1' | '2') => void }) {
  return (
    <div className={s.seg} role="radiogroup" aria-label="Trip type">
      {OPTS.map((o) => (
        <button key={o.v} type="button" role="radio" aria-checked={value === o.v} className={s.segBtn} onClick={() => onChange(o.v)}>
          {value === o.v && <motion.span layoutId="trip-hl" className={s.hl} transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
          {o.l}
        </button>
      ))}
    </div>
  );
}
