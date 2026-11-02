import { useState } from 'react';
import { actuatorHealth } from '../../api/healthApi';
import { actuatorMetrics, actuatorPrometheus, ping, reload } from '../../api/adminApi';
import { setServerUp, type HttpExchange } from '../../api/httpClient';
import { Button } from '../ui';
import { useSettings } from '../../context/SettingsContext';
import s from './layout.module.css';

type Op = 'ping' | 'health' | 'metrics' | 'prometheus' | 'reload';
const OPS: { op: Op; label: string; endpoint: string }[] = [
  { op: 'ping', label: 'Ping', endpoint: 'GET /ping' },
  { op: 'health', label: 'Health', endpoint: 'GET /actuator/health' },
  { op: 'metrics', label: 'Metrics', endpoint: 'GET /actuator/metrics' },
  { op: 'prometheus', label: 'Prometheus', endpoint: 'GET /actuator/prometheus' },
  { op: 'reload', label: 'Reload', endpoint: 'POST /reload' },
];

const run = (op: Op): Promise<HttpExchange<unknown>> => {
  switch (op) {
    case 'ping': return ping();
    case 'health': return actuatorHealth().then((h) => { setServerUp(h.response?.body?.status === 'UP'); return h; });
    case 'metrics': return actuatorMetrics();
    case 'prometheus': return actuatorPrometheus();
    case 'reload': return reload();
  }
};

const pretty = (ex: HttpExchange<unknown>) => {
  if (!ex.response) return ex.error ?? '';
  return ex.response.body != null ? JSON.stringify(ex.response.body, null, 2) : ex.response.bodyText;
};

/** Operational endpoints of connector-pkfare (API :9084 and actuator :7111), shown in the Settings drawer. */
export function ServerTools() {
  const { urls } = useSettings();
  const [busy, setBusy] = useState<Op | null>(null);
  const [last, setLast] = useState<{ op: Op; ex: HttpExchange<unknown> } | null>(null);
  const go = async (op: Op) => {
    if (op === 'reload' && !window.confirm('POST /reload reloads adapter configuration across the cluster. Continue?')) return;
    setBusy(op);
    const ex = await run(op);
    setLast({ op, ex });
    setBusy(null);
  };
  const ok = last && last.ex.response && last.ex.response.status < 400 && !last.ex.error;
  // QA exposes only /search, /qte and /order (no actuator, /ping or /reload).
  if (!urls.actuator.trim()) return <div className={s.field}>Server<span className={s.muted}>Not available on this server: it exposes only /search, /qte and /order.</span></div>;
  return (
    <div className={s.field}>Server
      <div className={s.serverOps}>
        {OPS.map(({ op, label, endpoint }) => (
          <Button key={op} size="sm" variant={op === 'reload' ? 'danger' : 'secondary'} disabled={busy !== null} onClick={() => go(op)} title={endpoint}>
            {busy === op ? '…' : label}
          </Button>
        ))}
      </div>
      {last && (
        <div className={s.serverOut}>
          <div className={s.serverHead}>
            <code>{OPS.find((o) => o.op === last.op)?.endpoint}</code>
            <span className={`badge badge--${ok ? 'success' : 'danger'}`}>{last.ex.response ? `HTTP ${last.ex.response.status}` : 'failed'}</span>
            <span className={s.muted}>{last.ex.durationMs} ms</span>
          </div>
          <pre className={s.serverPre}>{pretty(last.ex) || '(empty body)'}</pre>
        </div>
      )}
    </div>
  );
}
