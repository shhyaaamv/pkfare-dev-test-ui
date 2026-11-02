import { motion } from 'framer-motion';
import s from './search.module.css';

const CABINS = [{ v: 'Y', l: 'Economy' }, { v: 'S', l: 'Premium economy' }, { v: 'C', l: 'Business' }, { v: 'F', l: 'First' }];

export function CabinSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className={s.cabinBar} role="radiogroup" aria-label="Cabin class">
      {CABINS.map((c) => (
        <button key={c.v} type="button" role="radio" aria-checked={value === c.v} className={s.cabinBtn} onClick={() => onChange(c.v)}>
          {value === c.v && <motion.span layoutId="cabin-hl" className={s.hl} transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
          <span>{c.l}</span>
        </button>
      ))}
    </div>
  );
}
