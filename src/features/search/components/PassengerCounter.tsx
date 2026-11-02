import { AnimatePresence, motion } from 'framer-motion';
import { Popover } from '../../../components/ui';
import { UsersIcon, PlusIcon, MinusIcon, ChevronDownIcon } from '../../../assets/icons';
import s from '../search.module.css';

export interface Pax { adultNumber: number; childNumber: number; infantNumber: number }
export const MAX_PAX = 9;

export const paxSummary = (p: Pax): string => [
  `${p.adultNumber} ${p.adultNumber === 1 ? 'Adult' : 'Adults'}`,
  p.childNumber ? `${p.childNumber} ${p.childNumber === 1 ? 'Child' : 'Children'}` : '',
  p.infantNumber ? `${p.infantNumber} ${p.infantNumber === 1 ? 'Infant' : 'Infants'}` : '',
].filter(Boolean).join(', ');

function Num({ n }: { n: number }) {
  return (
    <span className={s.numWrap}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span key={n} className={s.num} initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -12, opacity: 0 }} transition={{ duration: 0.18 }}>{n}</motion.span>
      </AnimatePresence>
    </span>
  );
}

function Row({ label, hint, value, min, max, onChange }: { label: string; hint: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  return (
    <div className={s.paxRow}>
      <div><strong>{label}</strong><div className={s.hint}>{hint}</div></div>
      <div className={s.stepper}>
        <button type="button" aria-label={`Fewer ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)}><MinusIcon size={14} /></button>
        <Num n={value} />
        <button type="button" aria-label={`More ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)}><PlusIcon size={14} /></button>
      </div>
    </div>
  );
}

export function PassengerCounter({ value, onChange, error }: { value: Pax; onChange: (p: Pax) => void; error?: string }) {
  const total = value.adultNumber + value.childNumber + value.infantNumber;
  return (
    <div className={s.field}>
      <span className={s.label}>Passengers</span>
      <Popover trigger={({ open, toggle }) => (
        <button type="button" className={`${s.paxTrigger} ${error ? s.invalid : ''}`} onClick={toggle} aria-expanded={open}>
          <UsersIcon size={18} /><span>{paxSummary(value)}</span><ChevronDownIcon size={16} className={open ? s.flip : ''} />
        </button>
      )}>
        <div className={s.paxPanel}>
          <Row label="Adults" hint="12+ years" value={value.adultNumber} min={1} max={MAX_PAX - value.childNumber} onChange={(n) => onChange({ ...value, adultNumber: n, infantNumber: Math.min(value.infantNumber, n) })} />
          <Row label="Children" hint="2-11 years" value={value.childNumber} min={0} max={MAX_PAX - value.adultNumber} onChange={(n) => onChange({ ...value, childNumber: n })} />
          <Row label="Infants" hint="Under 2, max one per adult" value={value.infantNumber} min={0} max={value.adultNumber} onChange={(n) => onChange({ ...value, infantNumber: n })} />
          <div className={s.hint}>{total} passenger{total === 1 ? '' : 's'} (adults + children up to {MAX_PAX})</div>
        </div>
      </Popover>
      {error && <span className={s.err}>{error}</span>}
    </div>
  );
}
