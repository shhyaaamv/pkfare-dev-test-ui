import { useEffect, useMemo, useState } from 'react';
import type { HistoryEntry } from '../../../context/HistoryContext';
import { useResponseModified } from '../../../context/ResponseModifiedContext';
import { CopyIcon, DownloadIcon } from '../../../assets/icons';
import { JsonView } from './JsonView';
import s from './results.module.css';

const pretty = (v: unknown, fallback = ''): string => { try { return v === undefined || v === null ? fallback : JSON.stringify(v, null, 2); } catch { return fallback; } };
const prettyText = (t?: string): string => { if (!t) return ''; try { return JSON.stringify(JSON.parse(t), null, 2); } catch { return t; } };
const download = (name: string, text: string) => {
  const a = document.createElement('a'); const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
};

type Tab = 'request' | 'response' | 'meta';
export function RawView({ entry, onApply }: { entry: HistoryEntry; onApply: (parsed: unknown | null) => void }) {
  const [tab, setTab] = useState<Tab>('request');
  const [copied, setCopied] = useState(false);
  const [edited, setEdited] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const { setModified } = useResponseModified();
  const ex = entry.exchange;
  const original = useMemo(() => (ex?.response ? prettyText(ex.response.bodyText) || pretty(entry.response, '') : pretty(entry.response, ex?.error ?? '(no response)')), [ex, entry]);
  const isModified = edited !== null && edited !== original;
  useEffect(() => { setEdited(null); setEditing(false); setError(null); }, [entry.id]);
  useEffect(() => { setModified(isModified); }, [isModified, setModified]);
  useEffect(() => () => setModified(false), [setModified]);
  const revert = () => { setEdited(null); setEditing(false); setError(null); onApply(null); };
  const startEdit = () => { setDraft(edited ?? original); setError(null); setEditing(true); };
  const cancel = () => { setEditing(false); setError(null); };
  const done = () => {
    let parsed: unknown;
    try { parsed = JSON.parse(draft); } catch (e) { setError(`Invalid JSON: ${e instanceof Error ? e.message : String(e)}`); return; }
    setEdited(draft); setEditing(false); setError(null); onApply(parsed);
  };
  const text = useMemo(() => {
    if (tab === 'request') return prettyText(ex?.request.body) || pretty(entry.request, '(no request)');
    if (tab === 'response') return edited ?? original;
    return '';
  }, [tab, ex, entry, edited, original]);
  const big = text.length > 200_000;
  const copy = async () => { try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1200); } catch { /* ignore */ } };
  return (
    <div className="stack">
      <div className="row" role="tablist">
        {(['request', 'response', 'meta'] as Tab[]).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} aria-pressed={tab === t} className={`chip ${tab === t ? 'chip--active' : ''}`} onClick={() => setTab(t)}>
            {t === 'meta' ? 'Headers / URL / timing' : t[0].toUpperCase() + t.slice(1)}
          </button>
        ))}
        {tab !== 'meta' && <span className={s.spacer}>
          <span className="muted">{text.length < 1024 ? `${text.length} B` : `${(text.length / 1024).toFixed(1)} KB`}</span>
          {tab === 'response' && (editing ? <>
            <button className="btn btn-sm btn-primary" onClick={done}>Done</button>
            <button className="btn btn-sm" style={{ background: 'var(--error)', color: '#fff', borderColor: 'transparent' }} onClick={cancel}>Cancel</button>
          </> : <button className="btn btn-sm" onClick={startEdit}>Edit</button>)}
          {tab === 'response' && isModified && <button className="btn btn-sm" onClick={revert}>Revert</button>}
          <button className="btn btn-sm" onClick={copy}><CopyIcon size={14} /> {copied ? 'Copied' : 'Copy'}</button>
          <button className="btn btn-sm" onClick={() => download(`pkfare-search-${tab}.json`, text)}><DownloadIcon size={14} /> Download</button>
        </span>}
      </div>
      {tab === 'meta' ? (
        <div className="table-wrap"><table className="table"><tbody>
          <tr><th>Method</th><td className="mono">{ex?.request.method ?? 'POST'}</td></tr>
          <tr><th>URL</th><td className="mono">{ex?.request.url ?? '-'}</td></tr>
          <tr><th>HTTP status</th><td className="mono">{ex?.response ? `${ex.response.status} ${ex.response.statusText}` : (ex?.error ?? '-')}</td></tr>
          <tr><th>Duration</th><td className="mono">{ex?.durationMs ?? entry.durationMs} ms</td></tr>
          <tr><th>Started</th><td className="mono">{new Date(ex?.startedAt ?? entry.at).toISOString()}</td></tr>
          <tr><th>Request headers</th><td className="mono">{Object.entries(ex?.request.headers ?? {}).map(([k, v]) => <div key={k}>{k}: {v}</div>)}</td></tr>
          <tr><th>Response headers</th><td className="mono">{Object.entries(ex?.response?.headers ?? {}).map(([k, v]) => <div key={k}>{k}: {v}</div>)}</td></tr>
        </tbody></table></div>
      ) : tab === 'response' && editing ? (
        <>
          <textarea className={`code-block mono ${error ? 'is-invalid' : ''}`} rows={24} spellCheck={false} aria-label="Edit raw response" aria-invalid={!!error} value={draft} onChange={(e) => setDraft(e.target.value)} />
          {error && <div className="field__error" role="alert">{error}</div>}
        </>
      ) : <JsonView key={tab + entry.id} text={text} collapsedByDefault={big && tab === 'response'} />}
    </div>
  );
}
