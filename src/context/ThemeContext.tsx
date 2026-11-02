import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

/** Names must match [data-theme="..."] blocks in styles/themes.css (designer). */
export const THEMES = ["light", "dark", "ocean", "sky"] as const;
export type ThemeName = string;
const KEY = 'pkfare.theme';

interface ThemeCtx { theme: ThemeName; setTheme: (t: ThemeName) => void; themes: readonly string[] }
const Ctx = createContext<ThemeCtx | null>(null);

const initial = (): ThemeName => {
  try { const t = localStorage.getItem(KEY); if (t) return t; } catch { /* ignore */ }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<ThemeName>(initial);
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try { localStorage.setItem(KEY, theme); } catch { /* ignore */ }
  }, [theme]);
  return <Ctx.Provider value={{ theme, setTheme, themes: THEMES }}>{children}</Ctx.Provider>;
}
export const useTheme = (): ThemeCtx => { const c = useContext(Ctx); if (!c) throw new Error('useTheme outside ThemeProvider'); return c; };
