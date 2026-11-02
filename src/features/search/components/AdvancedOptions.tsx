import { useState } from 'react';
import { Modal } from '../../../components/ui';
import type { SearchFormState } from '../useSearchForm';
import s from '../search.module.css';

type Props = { form: SearchFormState; onChange: (p: Partial<SearchFormState>) => void; errors: Partial<Record<keyof SearchFormState, string>> };

export function AdvancedOptions({ form, onChange, errors }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={s.ghostBtn} onClick={() => setOpen(true)} aria-haspopup="dialog">Advanced{errors.vendorCode ? ' !' : ''}</button>
      <Modal open={open} onClose={() => setOpen(false)} title="Advanced options">
        <div className={s.advGrid}>
          <label className={s.field}><span className={s.label}>vendorCode</span>
            <input className={`${s.input} ${errors.vendorCode ? s.invalid : ''}`} value={form.vendorCode} onChange={(e) => onChange({ vendorCode: e.target.value })} />
            {errors.vendorCode && <span className={s.err}>{errors.vendorCode}</span>}</label>
          <label className={s.field}><span className={s.label}>cutOffTime</span>
            <input className={s.input} type="number" value={form.cutOffTime} onChange={(e) => onChange({ cutOffTime: Number(e.target.value) })} /></label>
          <label className={s.field}><span className={s.label}>returnTagPrice</span>
            <select className={s.input} value={form.returnTagPrice} onChange={(e) => onChange({ returnTagPrice: e.target.value as 'Y' | 'N' })}><option value="Y">Y</option><option value="N">N</option></select></label>
          <label className={s.field}><span className={s.label}>tag</span>
            <input className={s.input} value={form.tag} onChange={(e) => onChange({ tag: e.target.value })} placeholder="optional" /></label>
        </div>
      </Modal>
    </>
  );
}
