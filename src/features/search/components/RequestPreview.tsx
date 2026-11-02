import { useState } from 'react';
import { CopyIcon, CheckIcon, CodeIcon } from '../../../assets/icons';
import s from '../search.module.css';

interface Props { endpoint?: string; json: string; rawMode: boolean; rawText: string; onRawText: (t: string) => void; onToggleRaw: (on: boolean) => void }

export function RequestPreview({ endpoint = 'POST /search', json, rawMode, rawText, onRawText, onToggleRaw }: Props) {
  const [copied, setCopied] = useState(false);
  const text = rawMode ? rawText : json;
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1400); } catch { /* ignore */ }
  };
  let parseErr = '';
  if (rawMode) { try { JSON.parse(rawText); } catch (e) { parseErr = (e as Error).message; } }
  return (
    <div className={s.preview}>
      <div className={s.previewHead}>
        <span className={s.label}><CodeIcon size={14} /> {endpoint}</span>
        <span className={s.spacer} />
        <label className={s.switch}><input type="checkbox" checked={rawMode} onChange={(e) => onToggleRaw(e.target.checked)} /> Edit raw JSON</label>
        <button type="button" className={s.copyBtn} onClick={copy}>{copied ? <CheckIcon size={14} /> : <CopyIcon size={14} />}{copied ? 'Copied' : 'Copy'}</button>
      </div>
      {rawMode
        ? <textarea className={s.code} spellCheck={false} value={rawText} onChange={(e) => onRawText(e.target.value)} rows={16} aria-label="Raw request body" />
        : <pre className={s.code}>{json}</pre>}
      {rawMode && <div className={parseErr ? s.err : s.hint}>{parseErr ? `Invalid JSON (sent as-is): ${parseErr}` : 'Sent exactly as written'}</div>}
    </div>
  );
}
