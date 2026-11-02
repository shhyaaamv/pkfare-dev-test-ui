import { useState } from 'react';
import { useWarnings } from '../../context/WarningsContext';
import { Modal } from '../ui';
import { CheckIcon, CopyIcon } from '../../assets/icons';
import s from './layout.module.css';

export function WarningsButton() {
  const { warnings, validated, open, setOpen } = useWarnings();
  const [copied, setCopied] = useState(false);
  const copyAll = async () => {
    const text = warnings.map((w) => `${w.path}: ${w.message}`).join('\n');
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1200); } catch { /* ignore */ }
  };
  return (
    <>
      {validated && warnings.length === 0 && (
        <span className={`badge badge--success ${s.schemaBadge}`} role="status" title="Latest response passed schema validation">
          <span className={s.badgeDot} />Schema Validation Successful
        </span>
      )}
      {warnings.length > 0 && (
        <button className={`badge badge--danger ${s.schemaBadge} ${s.clickable}`} onClick={() => setOpen(true)} title={`${warnings.length} schema warning(s) - click to view`}>
          <span className={s.badgeDot} />Schema Validation Failed
        </button>
      )}
      <Modal open={open} onClose={() => setOpen(false)} className={s.errModal} title={<span className={s.errTitle}>Schema Validation Errors <span className={s.errCount}>{warnings.length}</span></span>}
        actions={<button className="btn btn-icon btn-sm" onClick={copyAll} aria-label="Copy all messages" title={copied ? 'Copied' : 'Copy all messages'}>{copied ? <CheckIcon size={16} /> : <CopyIcon size={16} />}</button>}>
        <div className={s.warnWrap}>
          <table className={s.warnTable}>
            <thead><tr><th>#</th><th>Path</th><th>Message</th></tr></thead>
            <tbody>{warnings.map((w, i) => <tr key={i}><td>{i + 1}</td><td><code>{w.path}</code></td><td>{w.message}</td></tr>)}<tr aria-hidden="true" className={s.warnEmpty}><td /><td /><td /></tr></tbody>
          </table>
        </div>
      </Modal>
    </>
  );
}
