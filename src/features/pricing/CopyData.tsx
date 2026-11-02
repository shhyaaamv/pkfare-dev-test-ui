import { useState } from 'react';
import { CheckIcon, CopyIcon } from '../../assets/icons';
import s from '../search/search.module.css';

/** Copy-to-clipboard button for a data token (or any text). */
export function CopyData({ text, label = 'Copy data value' }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => { try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1400); } catch { /* ignore */ } };
  return <button type="button" className={s.copyBtn} onClick={copy} disabled={!text} aria-label={label} title={label}>{copied ? <CheckIcon size={14} /> : <CopyIcon size={14} />}{copied ? 'Copied' : 'Copy'}</button>;
}
