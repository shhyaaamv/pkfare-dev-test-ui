import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarIcon, ChevronLeftIcon, ChevronRightIcon } from '../../../assets/icons';
import { fromYYYYMMDD, isValidYYYYMMDD, toYYYYMMDD } from '../../../utils/dates';
import { inRange, isDateDisabled, pickDate } from './dateRange';
import s from './search.module.css';

interface Props { tripType: '1' | '2'; fromDate: string; retDate: string; onChange: (p: { fromDate: string; retDate: string }) => void; errors?: { fromDate?: string; retDate?: string } }

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DOW = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const fmt = (v: string) => (isValidYYYYMMDD(v) ? fromYYYYMMDD(v).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '');

function Month({ year, month, children }: { year: number; month: number; children: (day: string) => React.ReactNode }) {
  const lead = (new Date(year, month, 1).getDay() + 6) % 7;
  const count = new Date(year, month + 1, 0).getDate();
  return (
    <div className={s.grid} role="grid" aria-label={`${MONTHS[month]} ${year}`}>
      {DOW.map((d) => <div key={d} className={s.dow}>{d}</div>)}
      {Array.from({ length: lead }, (_, i) => <div key={`b${i}`} />)}
      {Array.from({ length: count }, (_, i) => children(toYYYYMMDD(new Date(year, month, i + 1))))}
    </div>
  );
}

export function DatePicker({ tripType, fromDate, retDate, onChange, errors }: Props) {
  const today = useMemo(() => toYYYYMMDD(new Date()), []);
  const [open, setOpen] = useState(false);
  const [picking, setPicking] = useState<'from' | 'ret'>('from');
  const base = isValidYYYYMMDD(fromDate) ? fromYYYYMMDD(fromDate) : new Date();
  const [view, setView] = useState({ y: base.getFullYear(), m: base.getMonth() });
  const [up, setUp] = useState(false);
  const [right, setRight] = useState(false);
  const [hover, setHover] = useState('');
  const ref = useRef<HTMLDivElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const round = tripType === '2';

  useEffect(() => {
    if (!open) return;
    const md = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const kd = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); ref.current?.querySelector<HTMLElement>('button')?.focus(); } };
    document.addEventListener('mousedown', md); document.addEventListener('keydown', kd);
    return () => { document.removeEventListener('mousedown', md); document.removeEventListener('keydown', kd); };
  }, [open]);

  // flip above / align right when there is no room
  useEffect(() => {
    if (!open || !ref.current || !popRef.current) return;
    const t = ref.current.getBoundingClientRect(); const p = popRef.current.getBoundingClientRect();
    setUp(window.innerHeight - t.bottom < p.height + 12 && t.top > p.height + 12);
    setRight(t.left + p.width > window.innerWidth - 8 && t.right - p.width > 8);
  }, [open, view, tripType]);

  const toggle = () => {
    if (!open) { setPicking('from'); const b = isValidYYYYMMDD(fromDate) ? fromYYYYMMDD(fromDate) : new Date(); setView({ y: b.getFullYear(), m: b.getMonth() }); }
    setOpen((o) => !o);
  };
  const shift = (n: number) => setView((v) => { const d = new Date(v.y, v.m + n, 1); return { y: d.getFullYear(), m: d.getMonth() }; });
  const dis = (day: string) => isDateDisabled(day, { today, tripType, fromDate, retDate, picking });
  const choose = (day: string) => {
    if (dis(day)) return;
    const r = pickDate(day, { tripType, fromDate, retDate, picking });
    onChange({ fromDate: r.fromDate, retDate: r.retDate });
    setPicking(r.next);
    if (r.done) setOpen(false);
  };
  const second = new Date(view.y, view.m + 1, 1);
  const months = round ? [{ y: view.y, m: view.m }, { y: second.getFullYear(), m: second.getMonth() }] : [{ y: view.y, m: view.m }];
  const previewEnd = round && picking === 'ret' && hover && !dis(hover) ? hover : retDate;
  const err = errors?.fromDate || errors?.retDate;

  return (
    <div className="field" ref={ref} style={{ position: 'relative' }}>
      <label id="dp-label">{round ? 'Depart — Return' : 'Depart'}</label>
      <button type="button" className={s.trigger} aria-haspopup="dialog" aria-expanded={open} aria-labelledby="dp-label" aria-invalid={!!err} onClick={toggle}>
        <CalendarIcon />
        <span>{fmt(fromDate) || <span className={s.placeholder}>Depart</span>}</span>
        {round && <><span className={s.dash}>—</span><span>{fmt(retDate) || <span className={s.placeholder}>Return</span>}</span></>}
      </button>
      {err && <span className="field__error" role="alert">{errors?.fromDate || errors?.retDate}</span>}
      {errors?.fromDate && errors?.retDate && <span className="field__error" role="alert">{errors.retDate}</span>}
      <AnimatePresence>
        {open && (
          <motion.div ref={popRef} role="dialog" aria-label="Choose dates" className={`popover ${s.cal} ${up ? s.calUp : ''} ${right ? s.calRight : ''}`}
            initial={{ opacity: 0, scale: 0.96, y: up ? 6 : -6 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} transition={{ duration: 0.16 }}>
            <div className={s.months}>
              {months.map((mo, i) => (
                <div key={`${mo.y}-${mo.m}`} className={s.month}>
                  <div className={s.mHead}>
                    {i === 0 ? <button type="button" className="btn btn-icon btn-sm" aria-label="Previous month" onClick={() => shift(-1)}><ChevronLeftIcon /></button> : <span className={s.navPlaceholder} />}
                    <span>{MONTHS[mo.m]} {mo.y}</span>
                    {i === months.length - 1 ? <button type="button" className="btn btn-icon btn-sm" aria-label="Next month" onClick={() => shift(1)}><ChevronRightIcon /></button> : <span className={s.navPlaceholder} />}
                  </div>
                  <Month year={mo.y} month={mo.m}>
                    {(day) => {
                      const d = dis(day);
                      const sel = day === fromDate || (round && day === retDate);
                      const cls = [s.day, sel ? s.sel : '', round && inRange(day, fromDate, previewEnd) ? s.inRange : '', day === today ? s.today : ''].join(' ');
                      return (
                        <button key={day} type="button" role="gridcell" className={cls} aria-disabled={d} aria-selected={sel} aria-label={fromYYYYMMDD(day).toDateString()}
                          onClick={() => choose(day)} onMouseEnter={() => setHover(day)}>{+day.slice(6)}</button>
                      );
                    }}
                  </Month>
                </div>
              ))}
            </div>
            <div className={s.hint}>{round ? (picking === 'from' ? 'Select departure date' : 'Select return date (on or after departure)') : 'Select departure date'}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
