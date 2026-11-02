import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useSettings } from '../../context/SettingsContext';
import { useTheme } from '../../context/ThemeContext';
import { NavLink } from 'react-router-dom';
import { services } from '../../services/registry';
import { Button } from '../ui';
import { ServerTools } from './ServerTools';
import { SERVER_ENVS } from '../../api/serverEnv';
import s from './layout.module.css';

export function SettingsDrawer() {
  const { settings, update, updateUrls, reset, drawerOpen, closeDrawer } = useSettings();
  const { theme, setTheme, themes } = useTheme();
  useEffect(() => {
    if (!drawerOpen) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && closeDrawer();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [drawerOpen, closeDrawer]);
  return (
    <AnimatePresence>
      {drawerOpen && (
        <>
          <motion.div className={s.scrim} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={closeDrawer} />
          <motion.aside className={s.drawer} initial={{ x: 420 }} animate={{ x: 0 }} exit={{ x: 420 }} transition={{ type: 'tween', duration: 0.2 }}>
            <h3>Settings</h3>
            {SERVER_ENVS.map((env) => (
              <fieldset key={env.id} className={`${s.envFieldset} ${env.id === settings.serverEnv ? s.envFieldsetActive : ''}`}>
                <legend>{env.title}{env.id === settings.serverEnv ? ' (active)' : ''}</legend>
                <label className={s.field}>Adapter base URL<input value={settings.envUrls[env.id].api} placeholder="not configured" onChange={(e) => updateUrls(env.id, { api: e.target.value })} /></label>
                <label className={s.field}>Actuator base URL<input value={settings.envUrls[env.id].actuator} placeholder="none (no health check)" onChange={(e) => updateUrls(env.id, { actuator: e.target.value })} /></label>
              </fieldset>
            ))}
            <label className={s.field}>Default vendorCode<input value={settings.vendorCode} onChange={(e) => update({ vendorCode: e.target.value })} /></label>
            <label className={s.field}>Theme<select value={theme} onChange={(e) => setTheme(e.target.value)}>{themes.map((t) => <option key={t}>{t}</option>)}</select></label>
            <div className={s.field}>Services
              <div className={s.svcList}>{services.map((v) => (
                <NavLink key={v.id} to={v.path} className={s.svcLink} onClick={closeDrawer}>
                  <span>{v.label}</span><span className={s.muted}>{v.status === 'live' ? '' : 'planned'}</span>
                </NavLink>))}</div>
            </div>
            <ServerTools />
            <p className={s.muted}>Defaults use the Vite proxy (QA: /qa-api to pkfare-adapter.sandbox.verteil.com; Local: /api to :9084, /actuator-api to :7111). Use full URLs (http://host:9084) to bypass it; CORS must then be allowed. QA exposes only /search, /qte and /order, so it has no actuator: no health check, no server tools, and it is never auto-selected. On page load the first server whose actuator is up is selected (Local), unless QA was the last selection; an environment with no adapter URL is skipped.</p>
            <div className={s.actions}><Button variant="secondary" onClick={reset}>Reset</Button><Button onClick={closeDrawer}>Done</Button></div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
