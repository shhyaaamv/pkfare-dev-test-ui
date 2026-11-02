/** Adapter environments selectable from the header toggle. */
export type ServerEnvId = 'qa' | 'local';
export interface EnvUrls { api: string; actuator: string }

export const SERVER_ENVS: { id: ServerEnvId; label: string; title: string }[] = [
  { id: 'qa', label: 'QA', title: 'QA server' },
  { id: 'local', label: 'Local', title: 'Adapter running locally' },
];

/** Auto-detect order on page load: first environment whose actuator reports UP wins. */
export const DETECT_ORDER: ServerEnvId[] = ['qa', 'local'];

// QA reaches pkfare-adapter.sandbox.verteil.com through the Vite /qa-api proxy. That host only exposes /search, /qte and /order:
// no actuator (empty URL = no health checks, no auto-detection, no server tools) and no /ping or /reload.
// Local reaches the adapter on localhost:9084 / :7111 through the Vite proxy.
// An environment with an empty API URL is not configured: skipped by detection and disabled in the toggle.
export const DEFAULT_ENV_URLS: Record<ServerEnvId, EnvUrls> = {
  qa: { api: '/qa-api', actuator: '' },
  local: { api: '/api', actuator: '/actuator-api' },
};

export const isConfigured = (u: EnvUrls) => !!u.api.trim();
/** Whether the environment has an actuator to health-check (and the admin endpoints /ping, /reload, metrics). */
export const hasActuator = (u: EnvUrls) => isConfigured(u) && !!u.actuator.trim();

/** Standalone actuator probe (does not touch the shared base URLs or server-up state). */
export async function probeActuator(actuatorBase: string, timeoutMs = 3000): Promise<boolean> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(`${actuatorBase.replace(/\/$/, '')}/actuator/health`, { cache: 'no-store', signal: ctl.signal });
    const j = await r.json() as { status?: string };
    return j?.status === 'UP';
  } catch { return false; } finally { clearTimeout(t); }
}

/** Returns the first environment (in DETECT_ORDER) that is up, or null. Only environments with an actuator can be probed;
 *  identical actuator URLs are probed once. */
export async function detectServerEnv(urls: Record<ServerEnvId, EnvUrls>): Promise<ServerEnvId | null> {
  const cache = new Map<string, Promise<boolean>>();
  const probe = (a: string) => { if (!cache.has(a)) cache.set(a, probeActuator(a)); return cache.get(a)!; };
  // Fire all probes in parallel, then pick by priority.
  const candidates = DETECT_ORDER.filter(id => hasActuator(urls[id])).map(id => ({ id, up: probe(urls[id].actuator) }));
  for (const c of candidates) if (await c.up) return c.id;
  return null;
}
