import { defineConfig, loadEnv, type Plugin, type ProxyOptions } from 'vite';
import react from '@vitejs/plugin-react';

const HOST = 'https://qaapi.sandbox.verteil.com';
/** PKFARE adapter deployed on QA (API and actuator on the same host). */
const QA_ADAPTER = 'https://pkfare-adapter.sandbox.verteil.com';

/** Readable cause for a proxy connection error (the browser only sees the proxy's response). */
function describeProxyError(code: string | undefined, message: string, host: string): string {
  if (code?.startsWith('ERR_TLS_') || code === 'CERT_HAS_EXPIRED' || code === 'DEPTH_ZERO_SELF_SIGNED_CERT' || code === 'SELF_SIGNED_CERT_IN_CHAIN' || code === 'UNABLE_TO_VERIFY_LEAF_SIGNATURE') {
    const why = code === 'ERR_TLS_CERT_ALTNAME_INVALID' ? 'its TLS certificate is not valid for this host name'
      : code === 'CERT_HAS_EXPIRED' ? 'its TLS certificate has expired' : 'its TLS certificate is not trusted';
    return `${host}: ${why} (${code})`;
  }
  const why: Record<string, string> = {
    ECONNREFUSED: 'connection refused (is the adapter running?)', ENOTFOUND: 'host name not found (DNS)', EAI_AGAIN: 'DNS lookup failed',
    ETIMEDOUT: 'connection timed out', ECONNRESET: 'connection reset by the server', EHOSTUNREACH: 'host unreachable',
  };
  return `${host}: ${(code && why[code]) || message}${code ? ` (${code})` : ''}`;
}

/** Proxy entry that reports connection failures (TLS, refused, DNS, timeout) as a 502 with an X-Proxy-Error header and a JSON
 *  body, instead of Vite's empty 500. http() turns that into a readable exchange error. */
// user-agent must stay: the sandbox ALB's WAF rejects requests without one (403 from awselb).
const ADAPTER_HEADERS = new Set(['host', 'content-type', 'content-length', 'accept', 'accept-encoding', 'user-agent']);

function proxyTo(target: string, prefix: string): ProxyOptions {
  const host = new URL(target).host;
  return {
    target, changeOrigin: true, rewrite: (p) => p.replace(new RegExp(`^${prefix}`), ''),
    configure: (proxy) => proxy.on('proxyReq', (req) => {
      // Forward only what the adapter needs. The browser adds cookies (shared by every localhost port, e.g. another dev app's
      // PostHog cookie, which trips the sandbox ALB's WAF with a 403 from awselb), Origin/Referer, sec-fetch-*/sec-ch-ua*, etc.
      for (const h of req.getHeaderNames()) if (!ADAPTER_HEADERS.has(h)) req.removeHeader(h);
    }).on('error', (err: Error & { code?: string }, _req, res) => {
      if (!res || !('writeHead' in res) || res.headersSent || res.writableEnded) return;
      const detail = describeProxyError(err.code, err.message, host);
      res.writeHead(502, { 'Content-Type': 'application/json', 'X-Proxy-Error': err.code ?? 'PROXY_ERROR' });
      res.end(JSON.stringify({ proxyError: { code: err.code ?? null, target, message: err.message, detail } }));
    }),
  };
}

/** Dev-server only: fetches an OAuth2 client_credentials bearer token (cached until expiry) and injects it into /entrygate requests,
 *  so credentials never reach the browser. Set ENTRYGATE_CLIENT_ID / ENTRYGATE_CLIENT_SECRET in .env.local (git-ignored). */
function entrygateToken(id?: string, secret?: string): Plugin {
  let token = ''; let exp = 0; let inflight: Promise<string> | null = null;
  const fetchToken = async () => {
    const r = await fetch(`${HOST}/oauth2/token`, {
      method: 'POST', headers: { Authorization: `Basic ${btoa(`${id}:${secret}`)}`, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=client_credentials',
    });
    if (!r.ok) throw new Error(`token endpoint ${r.status}`);
    const j = await r.json() as { access_token: string; expires_in?: number };
    token = j.access_token; exp = Date.now() + ((j.expires_in ?? 3600) - 60) * 1000;
    return token;
  };
  return {
    name: 'entrygate-token',
    configureServer(server) {
      server.middlewares.use('/entrygate', (req: { headers: Record<string, unknown> }, _res: unknown, next: () => void) => {
        if (!id || !secret) return next();
        const p = Date.now() < exp ? Promise.resolve(token) : (inflight ??= fetchToken().finally(() => { inflight = null; }));
        p.then((t) => { req.headers.authorization = `Bearer ${t}`; next(); }, (e) => { console.error('[entrygate] token fetch failed:', e.message); next(); });
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  return {
    plugins: [react(), entrygateToken(env.ENTRYGATE_CLIENT_ID, env.ENTRYGATE_CLIENT_SECRET)],
    server: {
      port: 5173,
      proxy: {
        '/entrygate': {
          target: HOST, changeOrigin: true,
          // Server-side call: drop browser Origin/Referer/cookies/fetch-metadata so Entrygate's CORS check doesn't 403 localhost:5173.
          configure: (proxy) => proxy.on('proxyReq', (req) => { for (const h of ['origin', 'referer', 'cookie', 'sec-fetch-site', 'sec-fetch-mode', 'sec-fetch-dest']) req.removeHeader(h); }),
        },
        '/qa-api': proxyTo(QA_ADAPTER, '/qa-api'),
        '/api': proxyTo('http://localhost:9084', '/api'),
        '/actuator-api': proxyTo('http://localhost:7111', '/actuator-api'),
      },
    },
  };
});
