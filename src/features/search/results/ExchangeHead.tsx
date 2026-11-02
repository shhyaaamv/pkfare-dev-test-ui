import type { ReactNode } from 'react';
import { Badge, Card, Skeleton } from '../../../components/ui';
import type { SearchRequest } from '../../../types/search';
import { fmtDate } from './model';
import r from './results.module.css';

const tone = (st: number) => (st === 0 ? 'success' : st === 4 ? 'warning' : 'error') as 'success' | 'warning' | 'error';

export interface ExchangeHeadProps {
  status?: number;
  labels: Record<number, string>;
  msg?: string;
  httpStatus?: number;
  durationMs?: number;
  /** extra metrics after the time, e.g. offer counts (render `<b>` for numbers) */
  stats?: ReactNode;
  /** muted prefix naming the exchange, e.g. "Search" */
  label?: string;
  loading?: boolean;
  actions?: ReactNode;
  children?: ReactNode;
}

/** Status badge + message + HTTP / time metrics. Shared by every page that shows an adapter exchange. */
export function ExchangeHead({ status, labels, msg, httpStatus, durationMs, stats, label, loading, actions, children }: ExchangeHeadProps) {
  return (
    <Card className={r.head}>
      <div className={r.headRow}>
        <div className={r.metrics}>
          {loading ? <><Skeleton width={110} height={22} /><Skeleton width={260} height={14} /></> : <>
            {label && <b>{label}</b>}
            {status !== undefined ? <Badge tone={tone(status)}>{status} · {labels[status] ?? 'Unknown'}</Badge> : <Badge tone="error">No parsed response</Badge>}
            {msg && <span className="muted">{msg}</span>}
            <span className="muted">HTTP <b>{httpStatus ?? '-'}</b> · <b>{durationMs ?? '-'}</b> ms{stats ? <> · {stats}</> : null}</span>
          </>}
        </div>
        {actions && <div className="row" role="tablist">{actions}</div>}
      </div>
      {children}
    </Card>
  );
}

/** One-line summary of the search request an exchange belongs to. */
export function SearchRequestLine({ rq }: { rq?: Partial<SearchRequest> | null }) {
  return (
    <div className="muted" style={{ fontSize: 'var(--fs-sm)' }}>
      <b style={{ color: 'var(--text)' }}>{rq?.depCity ?? '?'} → {rq?.arrCity ?? '?'}</b> · {rq?.tripType === '2' ? 'Round trip' : 'One way'} · {fmtDate(rq?.fromDate)}{rq?.retDate ? ` / ${fmtDate(rq.retDate)}` : ''} · {rq?.adultNumber ?? 0}A {rq?.childNumber ?? 0}C {rq?.infantNumber ?? 0}I · Cabin {rq?.cabinClass ?? '-'} · {rq?.vendorCode ?? '-'}{rq?.cutOffTime !== undefined ? ` · cutoff ${rq.cutOffTime}` : ''}
    </div>
  );
}
