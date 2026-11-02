import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { setBaseUrls } from '../api/httpClient';
import { DEFAULT_ENV_URLS, detectServerEnv, hasActuator, isConfigured, type EnvUrls, type ServerEnvId } from '../api/serverEnv';

export interface Settings { serverEnv: ServerEnvId; envUrls: Record<ServerEnvId, EnvUrls>; vendorCode: string }
export const DEFAULT_SETTINGS: Settings = { serverEnv: 'local', envUrls: DEFAULT_ENV_URLS, vendorCode: 'PKFARETESTCODE' };
const KEY = 'pkfare.settings';

interface SettingsCtx {
  settings: Settings;
  /** Base URLs of the active environment. */
  urls: EnvUrls;
  update: (patch: Partial<Settings>) => void;
  setServerEnv: (env: ServerEnvId) => void;
  updateUrls: (env: ServerEnvId, patch: Partial<EnvUrls>) => void;
  reset: () => void;
  /** True while the on-load server auto-detection is running. */
  detecting: boolean;
  drawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
}
const Ctx = createContext<SettingsCtx | null>(null);

const load = (): Settings => {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings> & { apiBaseUrl?: string; actuatorBaseUrl?: string };
    const { 'qa-pf': _dropped, ...savedUrls } = (raw.envUrls ?? {}) as Partial<Record<string, EnvUrls>>;
    const envUrls = { ...DEFAULT_ENV_URLS, ...savedUrls } as Record<ServerEnvId, EnvUrls>;
    // Older saves have an empty QA entry, or a QA actuator on /qa-api (QA has none); fall back to the defaults.
    for (const id of Object.keys(DEFAULT_ENV_URLS) as ServerEnvId[]) if (!isConfigured(envUrls[id])) envUrls[id] = DEFAULT_ENV_URLS[id];
    if (envUrls.qa.api === '/qa-api' && envUrls.qa.actuator === '/qa-api') envUrls.qa = DEFAULT_ENV_URLS.qa;
    // QA must hit pkfare-adapter.sandbox.verteil.com (/qa-api); older saves may point it at the local /api proxy.
    if (envUrls.qa.api === '/api' || envUrls.qa.actuator === '/actuator-api') envUrls.qa = DEFAULT_ENV_URLS.qa;
    // Migrate the pre-environment single base-URL settings into the Local environment.
    if (!raw.envUrls && (raw.apiBaseUrl || raw.actuatorBaseUrl)) envUrls.local = { api: raw.apiBaseUrl ?? DEFAULT_ENV_URLS.local.api, actuator: raw.actuatorBaseUrl ?? DEFAULT_ENV_URLS.local.actuator };
    const s: Settings = { serverEnv: (raw.serverEnv as string) === 'qa-pf' ? 'qa' : raw.serverEnv ?? DEFAULT_SETTINGS.serverEnv, envUrls, vendorCode: raw.vendorCode ?? DEFAULT_SETTINGS.vendorCode };
    if (s.vendorCode === 'SHA-TEST') s.vendorCode = DEFAULT_SETTINGS.vendorCode;
    return s;
  } catch { return DEFAULT_SETTINGS; }
};

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(() => { const s = load(); const u = s.envUrls[s.serverEnv]; setBaseUrls(u.api, u.actuator); return s; });
  const [detecting, setDetecting] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const urls = settings.envUrls[settings.serverEnv];
  useEffect(() => { setBaseUrls(urls.api, urls.actuator); }, [urls.api, urls.actuator]);
  // QA recolors the UI green via <html data-env="qa"> (styles/themes.css).
  useEffect(() => {
    const el = document.documentElement;
    if (settings.serverEnv === 'local') el.removeAttribute('data-env'); else el.setAttribute('data-env', 'qa');
  }, [settings.serverEnv]);
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* ignore */ } }, [settings]);
  // On load, switch to the first environment that is up (Local; QA has no actuator). If none is up, keep the last selection.
  // An environment without an actuator (QA) cannot be probed: if it was the last selection, keep it and skip detection.
  useEffect(() => {
    let live = true;
    if (!hasActuator(settings.envUrls[settings.serverEnv]) && isConfigured(settings.envUrls[settings.serverEnv])) { setDetecting(false); return; }
    detectServerEnv(settings.envUrls).then(env => {
      if (!live) return;
      if (env) setSettings(s => ({ ...s, serverEnv: env }));
      setDetecting(false);
    });
    return () => { live = false; };
  }, []); // once per page load

  const value = useMemo<SettingsCtx>(() => ({
    settings, urls, detecting,
    update: (p) => setSettings((s) => ({ ...s, ...p })),
    setServerEnv: (serverEnv) => setSettings((s) => ({ ...s, serverEnv })),
    updateUrls: (env, p) => setSettings((s) => ({ ...s, envUrls: { ...s.envUrls, [env]: { ...s.envUrls[env], ...p } } })),
    reset: () => setSettings(DEFAULT_SETTINGS),
    drawerOpen, openDrawer: () => setDrawerOpen(true), closeDrawer: () => setDrawerOpen(false),
  }), [settings, urls, detecting, drawerOpen]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useSettings = (): SettingsCtx => { const c = useContext(Ctx); if (!c) throw new Error('useSettings outside SettingsProvider'); return c; };
