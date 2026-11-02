import { useCallback, useEffect, useState } from 'react';
import { checkHealth, type HealthState } from '../../api/healthApi';
import { onServerUpChange } from '../../api/httpClient';
import { RefreshIcon } from '../../assets/icons';
import { useSettings } from '../../context/SettingsContext';
import s from './layout.module.css';

const NO_ACTUATOR = 'No health check on this server: status follows the last API call';

export function HealthIndicator() {
  const { urls, detecting } = useSettings();
  const [state, setState] = useState<HealthState>('unknown');
  const [detail, setDetail] = useState('checking...');
  const run = useCallback(async () => {
    const r = await checkHealth();
    setState(r.state);
    setDetail(r.actuator ? `actuator: ${r.actuator.response?.body?.status ?? r.actuator.error}` : NO_ACTUATOR);
  }, []);
  // A request-time check or failure can change health; mirror it here.
  useEffect(() => onServerUpChange(up => setState(up ? 'up' : 'down')), []);
  // Initial check (and re-check on settings change); poll only while not connected.
  useEffect(() => { if (!detecting) run(); }, [run, detecting, urls.api, urls.actuator]);
  useEffect(() => {
    if (state === 'up' || detecting || !urls.actuator.trim()) return;
    const t = setInterval(run, 15000);
    return () => clearInterval(t);
  }, [state, run, detecting]);
  return (
    <button className={`badge badge--${state === 'up' ? 'success' : state === 'down' ? 'danger' : 'warning'} ${s.schemaBadge} ${s.clickable}`} onClick={run} title={state === 'up' ? detail : `${detail} - click to re-check server status`} aria-label="Server status, click to re-check">
      <span className={s.badgeDot} />{' '}{state === 'up' ? 'Server Connected' : detail === NO_ACTUATOR && state === 'unknown' ? 'No health check' : detail === 'checking...' ? 'Checking server…' : 'Server Unavailable'}
      {state !== 'up' && <RefreshIcon size={14} />}
    </button>
  );
}
