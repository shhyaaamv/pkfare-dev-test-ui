import { useEffect, useRef, useState } from 'react';
import { PlaneTakeoffIcon, PlaneLandingIcon, SwapIcon } from '../../../assets/icons';
import { AIRPORTS } from '../airports';
import s from './search.module.css';

interface Props { depCity: string; arrCity: string; onChange: (p: { depCity: string; arrCity: string }) => void; errors?: { depCity?: string; arrCity?: string } }
type Side = 'depCity' | 'arrCity';

const clean = (v: string) => v.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3);

function CityInput({ id, label, icon, value, error, onValue }: { id: string; label: string; icon: React.ReactNode; value: string; error?: string; onValue: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const [idx, setIdx] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const list = AIRPORTS.filter((a) => !value || a.code.startsWith(value) || a.city.toUpperCase().startsWith(value)).slice(0, 8);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open]);
  const pick = (c: string) => { onValue(c); setOpen(false); };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setIdx((i) => Math.min(i + 1, list.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setIdx((i) => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter' && open && list[idx]) { e.preventDefault(); pick(list[idx].code); }
    else if (e.key === 'Escape') setOpen(false);
  };
  return (
    <div className={`field ${s.wrap}`} ref={ref}>
      <label htmlFor={id}>{label}</label>
      <div className={`${s.inputWrap} ${s.bigWrap}`}>
        <span className={s.inputIcon}>{icon}</span>
        <input id={id} className={`${s.code} ${s.codeBig}`} value={value} maxLength={3} placeholder="IATA" autoComplete="off" role="combobox" aria-expanded={open} aria-controls={`${id}-list`}
          aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined}
          onChange={(e) => { onValue(clean(e.target.value)); setOpen(true); setIdx(0); }} onFocus={() => setOpen(true)} onKeyDown={onKey} />
        {open && list.length > 0 && (
          <div className={`popover ${s.sugg}`} id={`${id}-list`} role="listbox">
            {list.map((a, i) => (
              <button key={a.code} type="button" role="option" aria-selected={i === idx} className={s.opt} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(a.code)}>
                <span className={s.optCode}>{a.code}</span><span className="muted">{a.city}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      {error && <span className="field__error" id={`${id}-err`} role="alert">{error}</span>}
    </div>
  );
}

export function RouteFields({ depCity, arrCity, onChange, errors }: Props) {
  const [turns, setTurns] = useState(0);
  const set = (side: Side, v: string) => onChange({ depCity, arrCity, [side]: v });
  return (
    <div className={s.routeRow}>
      <CityInput id="route-dep" label="From" icon={<PlaneTakeoffIcon />} value={depCity} error={errors?.depCity} onValue={(v) => set('depCity', v)} />
      <button type="button" className={`btn btn-icon ${s.swap}`} aria-label="Swap origin and destination"
        onClick={() => { setTurns((t) => t + 1); onChange({ depCity: arrCity, arrCity: depCity }); }}>
        <span style={{ display: 'inline-flex', transition: 'transform var(--dur-slow) var(--ease-spring)', transform: `rotate(${turns * 180}deg)` }}><SwapIcon /></span>
      </button>
      <CityInput id="route-arr" label="To" icon={<PlaneLandingIcon />} value={arrCity} error={errors?.arrCity} onValue={(v) => set('arrCity', v)} />
    </div>
  );
}
