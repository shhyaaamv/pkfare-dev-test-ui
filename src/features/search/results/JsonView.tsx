import { Fragment, memo, useMemo, useState, type ReactNode } from 'react';

const TOKEN = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false)\b|\bnull\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;
function highlightLine(line: string): ReactNode {
  const out: ReactNode[] = []; let last = 0; let i = 0;
  for (const m of line.matchAll(TOKEN)) {
    const idx = m.index ?? 0;
    if (idx > last) out.push(line.slice(last, idx));
    const cls = m[1] ? (m[2] ? 'tok-key' : 'tok-string') : m[3] ? 'tok-bool' : m[0] === 'null' ? 'tok-null' : 'tok-number';
    out.push(<span key={i++} className={cls}>{m[1] && m[2] ? m[1] : m[0]}</span>);
    if (m[1] && m[2]) out.push(m[2]);
    last = idx + m[0].length;
  }
  out.push(line.slice(last));
  return out;
}
const Chunk = memo(({ lines }: { lines: string[] }) => (
  <>{lines.map((l, i) => <Fragment key={i}>{highlightLine(l)}{'\n'}</Fragment>)}</>
));

const PAGE = 1500;
/** Renders pretty JSON text incrementally (1500 lines at a time) so multi-MB bodies stay responsive. */
export function JsonView({ text, collapsedByDefault = false }: { text: string; collapsedByDefault?: boolean }) {
  const lines = useMemo(() => text.split('\n'), [text]);
  const [shown, setShown] = useState(PAGE);
  const [open, setOpen] = useState(!collapsedByDefault);
  const chunks = useMemo(() => {
    const r: string[][] = [];
    for (let i = 0; i < Math.min(shown, lines.length); i += PAGE) r.push(lines.slice(i, Math.min(i + PAGE, shown, lines.length)));
    return r;
  }, [lines, shown]);
  if (!open) return <button className="btn btn-sm" onClick={() => setOpen(true)}>Expand ({lines.length.toLocaleString()} lines)</button>;
  return (
    <div className="stack">
      <pre className="code-block">{chunks.map((c, i) => <Chunk key={i} lines={c} />)}</pre>
      <div className="row">
        {shown < lines.length && <>
          <span className="muted">Showing {Math.min(shown, lines.length).toLocaleString()} of {lines.length.toLocaleString()} lines</span>
          <button className="btn btn-sm" onClick={() => setShown((s) => s + PAGE * 4)}>Load more</button>
          <button className="btn btn-sm" onClick={() => setShown(lines.length)}>Load all</button>
        </>}
        {lines.length > 50 && <button className="btn btn-sm btn-ghost" onClick={() => setOpen(false)}>Collapse</button>}
      </div>
    </div>
  );
}
