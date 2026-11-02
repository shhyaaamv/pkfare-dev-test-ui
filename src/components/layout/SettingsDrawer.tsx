import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useSettings } from '../../context/SettingsContext';
import { useTheme } from '../../context/ThemeContext';
import { NavLink } from 'react-router-dom';
import { services } from '../../services/registry';
import { Button } from '../ui';
import s from './layout.module.css';

export function SettingsDrawer() {
  const { settings, update, reset, drawerOpen, closeDrawer } = useSettings();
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
            <label className={s.field}>Adapter base URL<input value={settings.apiBaseUrl} onChange={(e) => update({ apiBaseUrl: e.target.value })} /></label>
            <label className={s.field}>Actuator base URL<input value={settings.actuatorBaseUrl} onChange={(e) => update({ actuatorBaseUrl: e.target.value })} /></label>
            <label className={s.field}>Default vendorCode<input value={settings.vendorCode} onChange={(e) => update({ vendorCode: e.target.value })} /></label>
            <label className={s.field}>Theme<select value={theme} onChange={(e) => setTheme(e.target.value)}>{themes.map((t) => <option key={t}>{t}</option>)}</select></label>
            <div className={s.field}>Services
              <div className={s.svcList}>{services.map((v) => (
                <NavLink key={v.id} to={v.path} className={s.svcLink} onClick={closeDrawer}>
                  <span>{v.label}</span><span className={s.muted}>{v.status === 'live' ? '' : 'planned'}</span>
                </NavLink>))}</div>
            </div>
            <p className={s.muted}>Defaults use the Vite proxy (/api to :9022, /actuator-api to :7045). Use full URLs (http://host:9022) to bypass it; CORS must then be allowed.</p>
            <div className={s.actions}><Button variant="secondary" onClick={reset}>Reset</Button><Button onClick={closeDrawer}>Done</Button></div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
