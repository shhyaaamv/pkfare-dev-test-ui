import type { HttpExchange } from '../../../api/httpClient';

/** Method, URL, HTTP status, timing and request/response headers of an exchange. Shared by the search, QTE and order result pages. */
export function ExchangeMeta({ ex, durationMs, at }: { ex?: HttpExchange; durationMs?: number; at?: number }) {
  const headers = (h?: Record<string, string>) => {
    const e = Object.entries(h ?? {});
    return e.length ? e.map(([k, v]) => <div key={k}>{k}: {v}</div>) : <span className="muted">-</span>;
  };
  return (
    <div className="table-wrap"><table className="table"><tbody>
      <tr><th>Method</th><td className="mono">{ex?.request.method ?? 'POST'}</td></tr>
      <tr><th>URL</th><td className="mono">{ex?.request.url ?? '-'}</td></tr>
      <tr><th>HTTP status</th><td className="mono">{ex?.response ? `${ex.response.status} ${ex.response.statusText}` : (ex?.error ?? '-')}</td></tr>
      <tr><th>Duration</th><td className="mono">{ex?.durationMs ?? durationMs ?? '-'} ms</td></tr>
      <tr><th>Started</th><td className="mono">{new Date(ex?.startedAt ?? at ?? Date.now()).toISOString()}</td></tr>
      <tr><th>Request headers</th><td className="mono">{headers(ex?.request.headers)}</td></tr>
      <tr><th>Response headers</th><td className="mono">{headers(ex?.response?.headers)}</td></tr>
    </tbody></table></div>
  );
}
