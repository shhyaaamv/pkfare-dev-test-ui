import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { setBaseUrls } from '../api/httpClient';

export interface Settings { apiBaseUrl: string; actuatorBaseUrl: string; vendorCode: string }
export const DEFAULT_SETTINGS: Settings = { apiBaseUrl: '/api', actuatorBaseUrl: '/actuator-api', vendorCode: 'PKFARETESTCODE' };
const KEY = 'pkfare.settings';

interface SettingsCtx {
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
  reset: () => void;
  drawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
}
const Ctx = createContext<SettingsCtx | null>(null);

const load = (): Settings => {
  try { const s = { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; if (s.vendorCode === 'SHA-TEST') s.vendorCode = DEFAULT_SETTINGS.vendorCode; return s; } catch { return DEFAULT_SETTINGS; }
};

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(() => { const s = load(); setBaseUrls(s.apiBaseUrl, s.actuatorBaseUrl); return s; });
  const [drawerOpen, setDrawerOpen] = useState(false);
  useEffect(() => {
    setBaseUrls(settings.apiBaseUrl, settings.actuatorBaseUrl);
    try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* ignore */ }
  }, [settings]);
  const value = useMemo<SettingsCtx>(() => ({
    settings,
    update: (p) => setSettings((s) => ({ ...s, ...p })),
    reset: () => setSettings(DEFAULT_SETTINGS),
    drawerOpen, openDrawer: () => setDrawerOpen(true), closeDrawer: () => setDrawerOpen(false),
  }), [settings, drawerOpen]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useSettings = (): SettingsCtx => { const c = useContext(Ctx); if (!c) throw new Error('useSettings outside SettingsProvider'); return c; };
