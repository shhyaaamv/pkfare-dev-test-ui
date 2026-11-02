import { useCallback, useEffect, useState } from 'react';
import { checkHealth, type HealthState } from '../../api/healthApi';
import { RefreshIcon } from '../../assets/icons';
import { useSettings } from '../../context/SettingsContext';
import s from './layout.module.css';

export function HealthIndicator() {
  const { settings } = useSettings();
  const [state, setState] = useState<HealthState>('unknown');
  const [detail, setDetail] = useState('checking...');
  const run = useCallback(async () => {
    const r = await checkHealth();
    setState(r.state);
    setDetail(`/ping: ${r.ping.response?.status ?? r.ping.error} | actuator: ${r.actuator.response?.body?.status ?? r.actuator.error}`);
  }, []);
  useEffect(() => { run(); const t = setInterval(run, 15000); return () => clearInterval(t); }, [run, settings.apiBaseUrl, settings.actuatorBaseUrl]);
  return (
    <button className={`badge badge--${state === 'up' ? 'success' : state === 'down' ? 'danger' : 'warning'} ${s.schemaBadge} ${s.clickable}`} onClick={run} title={state === 'up' ? detail : `${detail} - click to re-check server status`} aria-label="Server status, click to re-check">
      <span className={s.badgeDot} />{' '}{state === 'up' ? 'Healthy' : state === 'down' ? 'Server not found' : 'Degraded'}
      {state !== 'up' && <RefreshIcon size={14} />}
    </button>
  );
}
