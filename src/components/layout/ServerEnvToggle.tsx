import { SERVER_ENVS, isConfigured } from '../../api/serverEnv';
import { useSettings } from '../../context/SettingsContext';
import s from './layout.module.css';

/** Header switch between QA and Local. Auto-selected on page load by SettingsProvider. */
export function ServerEnvToggle() {
  const { settings, setServerEnv, detecting } = useSettings();
  const idx = SERVER_ENVS.findIndex(e => e.id === settings.serverEnv);
  return (
    <div className={`${s.envToggle} ${detecting ? s.envDetecting : ''}`} role="radiogroup" aria-label="Adapter server" aria-busy={detecting}
      style={{ ['--env-idx' as string]: idx, ['--env-n' as string]: SERVER_ENVS.length }}
      title={detecting ? 'Detecting which server is up…' : undefined}>
      <span className={s.envThumb} aria-hidden="true" />
      {SERVER_ENVS.map(e => {
        const u = settings.envUrls[e.id];
        const ok = isConfigured(u);
        const active = e.id === settings.serverEnv;
        return (
          <button key={e.id} type="button" role="radio" aria-checked={active} disabled={!ok || detecting}
            className={`${s.envOpt} ${active ? s.envActive : ''}`} onClick={() => setServerEnv(e.id)}
            title={ok ? `${e.title}\nAPI ${u.api} · actuator ${u.actuator || 'none (no health check)'}` : `${e.title}: no URL configured yet (Settings)`}>
            {e.label}
          </button>
        );
      })}
    </div>
  );
}
