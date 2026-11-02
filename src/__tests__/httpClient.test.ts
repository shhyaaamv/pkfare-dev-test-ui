import { afterEach, describe, expect, it, vi } from 'vitest';
import { http, setBaseUrls } from '../api/httpClient';

const stubFetch = (status: number, body: string, headers: Record<string, string> = {}) =>
  vi.stubGlobal('fetch', vi.fn(async () => new Response(body, { status, statusText: status === 502 ? 'Bad Gateway' : 'Internal Server Error', headers })));

describe('http() proxy and empty-body errors', () => {
  afterEach(() => vi.unstubAllGlobals());
  // No actuator URL (like QA), so there is no health pre-check fetch.
  setBaseUrls('/qa-api', '');

  it('reports a dev-proxy connection failure (bad TLS certificate) as an unreachable server, not a backend response', async () => {
    stubFetch(502, JSON.stringify({ proxyError: { code: 'ERR_TLS_CERT_ALTNAME_INVALID', detail: 'pkfare-adapter.sandbox.verteil.com: its TLS certificate is not valid for this host name (ERR_TLS_CERT_ALTNAME_INVALID)' } }),
      { 'X-Proxy-Error': 'ERR_TLS_CERT_ALTNAME_INVALID' });
    const ex = await http('/search', { method: 'POST', body: {} });
    expect(ex.response).toBeUndefined();
    expect(ex.error).toBe('Server unreachable: pkfare-adapter.sandbox.verteil.com: its TLS certificate is not valid for this host name (ERR_TLS_CERT_ALTNAME_INVALID)');
  });

  it('falls back to the error code when the proxy body is not JSON', async () => {
    stubFetch(502, 'oops', { 'X-Proxy-Error': 'ECONNREFUSED' });
    expect((await http('/search', { method: 'POST', body: {} })).error).toBe('Server unreachable: ECONNREFUSED');
  });

  it('names an HTTP error with an empty body instead of leaving the error blank', async () => {
    stubFetch(500, '');
    const ex = await http('/search', { method: 'POST', body: {} });
    expect(ex.response?.status).toBe(500);
    expect(ex.error).toBe('HTTP 500 Internal Server Error with an empty body');
  });
});

describe('HTML error pages', () => {
  it('describes a 403 Forbidden HTML page and flags the exchange as failed', async () => {
    const { http, isFailedExchange, setBaseUrls } = await import('../api/httpClient');
    setBaseUrls('/qa-api', '');
    vi.stubGlobal('fetch', vi.fn(async () => new Response('<html><head><title>403 Forbidden</title></head><body>nginx</body></html>', { status: 403, statusText: 'Forbidden', headers: { 'content-type': 'text/html' } })));
    const ex = await http('/search', { method: 'POST', body: {} });
    vi.unstubAllGlobals();
    expect(ex.response?.status).toBe(403);
    expect(ex.error).toMatch(/^HTTP 403 Forbidden: The server refused the request/);
    expect(isFailedExchange(ex)).toBe(true);
  });
});
