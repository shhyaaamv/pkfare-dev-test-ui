import { useState } from 'react';
import { Modal } from '../../../components/ui';
import { offsetFromToday } from '../../../utils/dates';
import type { SearchFormState } from '../useSearchForm';
import s from '../search.module.css';

export interface Scenario { label: string; kind: 'ok' | 'fail'; patch?: Partial<SearchFormState>; raw?: (vendorCode: string) => string }

const j = (o: Record<string, unknown>) => JSON.stringify(o, null, 2);
const base = (v: string, extra: Record<string, unknown> = {}, omit: string[] = []) => {
  const o: Record<string, unknown> = { adultNumber: 1, arrCity: 'DXB', cabinClass: 'Y', childNumber: 0, cutOffTime: 28000, depCity: 'COK',
    fromDate: offsetFromToday(30), infantNumber: 0, retDate: offsetFromToday(37), returnTagPrice: 'Y', tag: '', tripType: '2', vendorCode: v, ...extra };
  omit.forEach((k) => delete o[k]);
  return j(o);
};

export const SCENARIOS: Scenario[] = [
  { label: 'Round trip 2/1/1', kind: 'ok', patch: { tripType: '2', adultNumber: 2, childNumber: 1, infantNumber: 1, cabinClass: 'Y', depCity: 'COK', arrCity: 'DXB' } },
  { label: 'One way', kind: 'ok', patch: { tripType: '1', adultNumber: 1, childNumber: 0, infantNumber: 0, cabinClass: 'Y', depCity: 'COK', arrCity: 'DXB' } },
  { label: 'Business', kind: 'ok', patch: { tripType: '2', cabinClass: 'C', adultNumber: 1, childNumber: 0, infantNumber: 0 } },
  { label: 'Premium (S)', kind: 'ok', patch: { tripType: '2', cabinClass: 'S', adultNumber: 1, childNumber: 0, infantNumber: 0 } },
  { label: 'First', kind: 'ok', patch: { tripType: '2', cabinClass: 'F', adultNumber: 1, childNumber: 0, infantNumber: 0 } },
  { label: '9 ADT', kind: 'ok', patch: { tripType: '2', cabinClass: 'Y', adultNumber: 9, childNumber: 0, infantNumber: 0 } },
  { label: 'Unserved ZZZ-YYY', kind: 'ok', patch: { depCity: 'ZZZ', arrCity: 'YYY', adultNumber: 1, childNumber: 0, infantNumber: 0, tripType: '2' } },
  { label: 'adultNumber 0', kind: 'fail', patch: { adultNumber: 0, childNumber: 0, infantNumber: 0 } },
  { label: 'adultNumber 10', kind: 'fail', patch: { adultNumber: 10, childNumber: 0, infantNumber: 0 } },
  { label: 'childNumber -1', kind: 'fail', patch: { childNumber: -1 } },
  { label: 'Infants > adults', kind: 'fail', patch: { adultNumber: 1, infantNumber: 2 } },
  { label: 'depCity not IATA', kind: 'fail', patch: { depCity: 'COCHIN' } },
  { label: 'tripType 3', kind: 'fail', raw: (v) => base(v, { tripType: '3' }) },
  { label: 'fromDate bad format', kind: 'fail', patch: { fromDate: '2026-12-01' } },
  { label: 'Round trip, no retDate', kind: 'fail', raw: (v) => base(v, {}, ['retDate']) },
  { label: 'retDate before fromDate', kind: 'fail', patch: { fromDate: offsetFromToday(37), retDate: offsetFromToday(30) } },
  { label: 'cabinClass X', kind: 'fail', patch: { cabinClass: 'X' } },
  { label: 'arrCity missing', kind: 'fail', raw: (v) => base(v, {}, ['arrCity']) },
  { label: 'Unknown vendor', kind: 'fail', patch: { vendorCode: 'NOT-A-VENDOR' } },
  { label: 'Missing vendorCode', kind: 'fail', raw: (v) => base(v, {}, ['vendorCode']) },
  { label: 'Invalid JSON', kind: 'fail', raw: (v) => `{ "vendorCode": "${v}", "adultNumber":` },
];

export function ScenarioPresets({ onPick, active }: { onPick: (sc: Scenario) => void; active?: string | null }) {
  const [open, setOpen] = useState(false);
  const group = (kind: Scenario['kind'], title: string) => (
    <div className={s.chipGroup}>
      <span className={s.label}>{title}</span>
      <div className={s.chips}>
        {SCENARIOS.filter((x) => x.kind === kind).map((sc) => (
          <button key={sc.label} type="button" className={`${s.chip} ${kind === 'fail' ? s.chipFail : ''} ${active === sc.label ? s.chipOn : ''}`}
            onClick={() => { onPick(sc); setOpen(false); }}>{sc.label}</button>
        ))}
      </div>
    </div>
  );
  return (
    <>
      <button type="button" className={`${s.ghostBtn} ${s.presetsBtn}`} onClick={() => setOpen(true)} aria-haspopup="dialog">Presets</button>
      <Modal open={open} onClose={() => setOpen(false)} title="Scenario presets">
        <div className={s.presets}>{group('ok', 'Scenarios')}{group('fail', 'Validation and error cases')}</div>
      </Modal>
    </>
  );
}
