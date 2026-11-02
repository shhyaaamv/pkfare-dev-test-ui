import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../ui/Logo';
import { SettingsIcon, SunIcon, MoonIcon } from '../../assets/icons';
import { useTheme } from '../../context/ThemeContext';
import { useSettings } from '../../context/SettingsContext';
import { useResponseModified } from '../../context/ResponseModifiedContext';
import { HealthIndicator } from './HealthIndicator';
import { ServerEnvToggle } from './ServerEnvToggle';
import { PageTransition } from './PageTransition';
import { ServiceBreadcrumbs } from './ServiceBreadcrumbs';
import { SettingsDrawer } from './SettingsDrawer';
import { WarningsButton } from './WarningsButton';
import s from './layout.module.css';

export function AppShell() {
  const { theme, setTheme } = useTheme();
  const dark = theme !== 'light' && theme !== 'sky';
  const { openDrawer } = useSettings();
  const { modified } = useResponseModified();
  const shellRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = shellRef.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const target = { x: 0, y: 0 }, cur = { x: 0, y: 0 };
    let raf = 0;
    const tick = () => {
      cur.x += (target.x - cur.x) * 0.06; cur.y += (target.y - cur.y) * 0.06;
      el.style.setProperty('--mx', cur.x.toFixed(3)); el.style.setProperty('--my', cur.y.toFixed(3));
      raf = Math.abs(target.x - cur.x) + Math.abs(target.y - cur.y) > 0.001 ? requestAnimationFrame(tick) : 0;
    };
    const move = (e: MouseEvent) => {
      target.x = (e.clientX / window.innerWidth) * 2 - 1; target.y = (e.clientY / window.innerHeight) * 2 - 1;
      if (!raf) raf = requestAnimationFrame(tick);
    };
    window.addEventListener('mousemove', move);
    return () => { window.removeEventListener('mousemove', move); cancelAnimationFrame(raf); };
  }, []);
  return (
    <div className={s.shell} ref={shellRef}>
      <header className={s.header}>
        <Link to="/" className={s.title}><Logo size={28} showWordmark={false} /><span className={s.titleText}><span>Verteil Technologies</span><small className={s.subtitle}>pkfare-adapter</small></span></Link>
        <span className={s.spacer} />
        <div className={s.actions}>
          {modified && <span className={`badge badge--warning ${s.schemaBadge}`} role="status" title="The raw response was edited and differs from what the server returned"><span className={s.badgeDot} />Response modified</span>}
          <WarningsButton />
          <ServerEnvToggle />
          <HealthIndicator />
          <button className={s.iconBtn} onClick={() => setTheme(dark ? 'light' : 'dark')} aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'} title={dark ? 'Light theme' : 'Dark theme'}>
            {dark ? <SunIcon size={16} /> : <MoonIcon size={16} />}
          </button>
          <button className={s.iconBtn} onClick={openDrawer} aria-label="Settings"><SettingsIcon size={16} /></button>
        </div>
      </header>
      <main className={s.main}>
        <div className={s.crumbBar}><ServiceBreadcrumbs /></div>
        <PageTransition />
      </main>
      <footer className={s.footer}>
        <span>PKFARE Verteil Developer Testing Portal</span>
        <span aria-hidden="true">·</span>
        <span>v0.1.0 · {new Date().getFullYear()}</span>
      </footer>
      <SettingsDrawer />
    </div>
  );
}
