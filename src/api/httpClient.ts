export interface HttpExchange<T = unknown> {
  id: string;
  startedAt: number;
  durationMs: number;
  request: { method: string; url: string; headers: Record<string, string>; body?: string };
  response?: { status: number; statusText: string; headers: Record<string, string>; bodyText: string; body: T | null };
  error?: string; // network error / abort / non-JSON body
  aborted?: boolean;
}

let baseUrl = '/api';
let actuatorUrl = '/actuator-api';
export const setBaseUrls = (api: string, actuator: string) => { baseUrl = api.replace(/\/$/, ''); actuatorUrl = actuator.replace(/\/$/, ''); };
export const getBaseUrls = () => ({ api: baseUrl, actuator: actuatorUrl });

export interface RequestOptions {
  method?: 'GET' | 'POST';
  body?: unknown;
  rawBody?: string; // send as-is (e.g. malformed JSON tests); wins over body
  headers?: Record<string, string>;
  signal?: AbortSignal;
  target?: 'api' | 'actuator';
}

/** Never throws: always resolves with an HttpExchange (error field set on failure). */
export async function http<T = unknown>(path: string, opts: RequestOptions = {}): Promise<HttpExchange<T>> {
  const method = opts.method ?? 'GET';
  const url = `${opts.target === 'actuator' ? actuatorUrl : baseUrl}${path}`;
  const bodyStr = opts.rawBody ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined);
  const headers: Record<string, string> = { ...(bodyStr !== undefined ? { 'Content-Type': 'application/json' } : {}), ...opts.headers };
  const ex: HttpExchange<T> = { id: crypto.randomUUID(), startedAt: Date.now(), durationMs: 0, request: { method, url, headers, body: bodyStr } };
  const t0 = performance.now();
  try {
    const res = await fetch(url, { method, headers, body: bodyStr, signal: opts.signal, cache: 'no-store' });
    const text = await res.text();
    const resHeaders: Record<string, string> = {};
    res.headers.forEach((v, k) => { resHeaders[k] = v; });
    let parsed: T | null = null;
    try { parsed = text ? (JSON.parse(text) as T) : null; } catch { ex.error = 'Response body is not valid JSON'; }
    ex.response = { status: res.status, statusText: res.statusText, headers: resHeaders, bodyText: text, body: parsed };
  } catch (e) {
    ex.aborted = (e as Error).name === 'AbortError';
    ex.error = ex.aborted ? 'Request aborted' : `Network error: ${(e as Error).message}`;
  }
  ex.durationMs = Math.round(performance.now() - t0);
  return ex;
}
