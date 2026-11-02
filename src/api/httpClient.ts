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
const entrygateUrl = '/entrygate'; // Vite proxy -> https://qaapi.sandbox.verteil.com/entrygate
export const setBaseUrls = (api: string, actuator: string) => { baseUrl = api.replace(/\/$/, ''); actuatorUrl = actuator.replace(/\/$/, ''); };
export const getBaseUrls = () => ({ api: baseUrl, actuator: actuatorUrl });

// Last known server health, shared with HealthIndicator. API requests are pre-checked against
// actuator only while the server is not known to be up (never when it is healthy).
// Without an actuator URL (QA) there is no health check: health follows the outcome of API calls instead.
export const hasActuatorUrl = () => !!actuatorUrl;
let serverUp = false;
const healthListeners = new Set<(up: boolean) => void>();
export const setServerUp = (up: boolean) => { if (up !== serverUp) { serverUp = up; healthListeners.forEach(l => l(up)); } };
export const onServerUpChange = (l: (up: boolean) => void) => { healthListeners.add(l); return () => { healthListeners.delete(l); }; };

/** Re-verify health via actuator (fire-and-forget); used after server errors on service calls. */
const recheckHealth = () => {
  if (!actuatorUrl) { setServerUp(false); return; }
  http<{ status: string }>('/actuator/health', { target: 'actuator' })
    .then(h => setServerUp(h.response?.body?.status === 'UP'));
};

export interface RequestOptions {
  method?: 'GET' | 'POST';
  body?: unknown;
  rawBody?: string; // send as-is (e.g. malformed JSON tests); wins over body
  headers?: Record<string, string>;
  signal?: AbortSignal;
  target?: 'api' | 'actuator' | 'entrygate';
  /** 'text' for text/plain endpoints (GET /ping, /actuator/prometheus): body stays null, no JSON error. */
  responseType?: 'json' | 'text';
  /** Skip the actuator pre-check (e.g. GET /ping, which probes the API port on its own). */
  skipHealthCheck?: boolean;
}

/** Human-readable message for an HTTP error whose body is not JSON (e.g. an HTML 403 page from a gateway/WAF). */
export function describeHtmlError(status: number, statusText: string, body: string): string {
  const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(body)?.[1]?.replace(/\s+/g, ' ').trim();
  const head = `HTTP ${status} ${statusText || title || ''}`.trim();
  const hint = status === 403
    ? 'The server refused the request (403 Forbidden). The gateway in front of the adapter is blocking it: check that you are on the VPN and that your IP is whitelisted.'
    : status === 401 ? 'The request was not authorized (401 Unauthorized).'
    : status === 404 ? 'The endpoint was not found (404). Check the adapter URL in Settings.'
    : 'The server returned an error page instead of a JSON response.';
  return `${head}: ${hint}${title && !head.includes(title) ? ` (page title: "${title}")` : ''}`;
}

/** True when the exchange produced no usable JSON response (no response, or an HTTP error with a non-JSON body): show the error popup. */
export const isFailedExchange = (ex: HttpExchange) => !!ex.error && (!ex.response || (ex.response.status >= 400 && ex.response.body === null));

/** Never throws: always resolves with an HttpExchange (error field set on failure). */
export async function http<T = unknown>(path: string, opts: RequestOptions = {}): Promise<HttpExchange<T>> {
  const method = opts.method ?? 'GET';
  const url = `${opts.target === 'actuator' ? actuatorUrl : opts.target === 'entrygate' ? entrygateUrl : baseUrl}${path}`;
  const bodyStr = opts.rawBody ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined);
  const headers: Record<string, string> = { ...(bodyStr !== undefined ? { 'Content-Type': 'application/json' } : {}), ...opts.headers };
  const ex: HttpExchange<T> = { id: crypto.randomUUID(), startedAt: Date.now(), durationMs: 0, request: { method, url, headers, body: bodyStr } };
  const t0 = performance.now();
  if (opts.target !== 'actuator' && opts.target !== 'entrygate' && !opts.skipHealthCheck && !serverUp && actuatorUrl) {
    const h = await http<{ status: string }>('/actuator/health', { target: 'actuator', signal: opts.signal });
    const up = h.response?.body?.status === 'UP';
    setServerUp(up);
    if (!up) {
      ex.error = `Server unavailable (actuator: ${h.response?.body?.status ?? h.error ?? h.response?.status})`;
      ex.durationMs = Math.round(performance.now() - t0);
      return ex;
    }
  }
  try {
    const res = await fetch(url, { method, headers, body: bodyStr, signal: opts.signal, cache: 'no-store' });
    const text = await res.text();
    const resHeaders: Record<string, string> = {};
    res.headers.forEach((v, k) => { resHeaders[k] = v; });
    let parsed: T | null = null;
    if (opts.responseType !== 'text') try { parsed = text ? (JSON.parse(text) as T) : null; } catch { ex.error = 'Response body is not valid JSON'; }
    if (resHeaders['x-proxy-error']) {
      // The dev proxy could not reach the backend (TLS, refused, DNS, timeout): no backend response, report the cause.
      let detail = '';
      try { detail = (JSON.parse(text) as { proxyError?: { detail?: string } }).proxyError?.detail ?? ''; } catch { /* plain body */ }
      ex.error = `Server unreachable: ${detail || resHeaders['x-proxy-error']}`;
      ex.durationMs = Math.round(performance.now() - t0);
      if ((opts.target ?? 'api') === 'api') setServerUp(false);
      return ex;
    }
    ex.response = { status: res.status, statusText: res.statusText, headers: resHeaders, bodyText: text, body: parsed };
    if (!text && res.status >= 400) ex.error = `HTTP ${res.status} ${res.statusText} with an empty body`;
    else if (res.status >= 400 && parsed === null) ex.error = describeHtmlError(res.status, res.statusText, text);
    if (res.status >= 500 && (opts.target ?? 'api') === 'api') recheckHealth();
    else if (!actuatorUrl && (opts.target ?? 'api') === 'api') setServerUp(true);
  } catch (e) {
    ex.aborted = (e as Error).name === 'AbortError';
    ex.error = ex.aborted ? 'Request aborted' : `Network error: ${(e as Error).message}`;
    if (!ex.aborted && (opts.target ?? 'api') === 'api') recheckHealth();
  }
  ex.durationMs = Math.round(performance.now() - t0);
  return ex;
}
