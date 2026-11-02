import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useHistory } from '../../context';
import { Card, Skeleton } from '../../components/ui';
import { ORDER_STATUS_HINTS, ORDER_STATUS_LABELS, type OrderPassenger, type OrderRequest, type OrderResponse } from '../../types/order';
import type { QteResponse } from '../../types/pricing';
import { ExchangeHead } from '../search/results/ExchangeHead';
import { JsonView } from '../search/results/JsonView';
import { ExchangeMeta } from '../search/results/ExchangeMeta';
import { DirectionBlock, DirectionSummary, TicketDetails } from '../search/results/OfferCard';
import { fmtDate, money } from '../search/results/model';
import { airlineLabel, useAirlines } from '../search/airlinesCache';
import { CopyData } from '../pricing/CopyData';
import { toPricedOffer } from '../pricing/pricedOffer';
import { paxCode } from './buildOrder';
import { usePendingOrder } from './pricedForOrder';
import r from '../search/results/results.module.css';
import p from '../pricing/pricing.module.css';
import b from './booking.module.css';

type View = 'order' | 'response' | 'request' | 'headers';

const prettyText = (t?: string): string => { if (!t) return ''; try { return JSON.stringify(JSON.parse(t), null, 2); } catch { return t; } };
/** Passengers per type of the order request, in the shape `ticketTotal()` expects. */
const paxCounts = (pax?: OrderPassenger[] | null): Record<number, number> => {
  const c: Record<number, number> = { 0: 0, 1: 0, 2: 0 };
  (pax ?? []).forEach((x) => { c[x.passengerType] = (c[x.passengerType] ?? 0) + 1; });
  return c;
};

/** Result of an Order exchange: PNR / order numbers, passengers and the booked itinerary, plus the raw response and request. */
export function BookingResultsPage() {
  const history = useHistory();
  const pending = usePendingOrder();
  const airlineMap = useAirlines();
  const [view, setView] = useState<View | null>(null);
  const found = history.activeId ? history.get(history.activeId) : undefined;
  const entry = found?.service === 'booking' ? found : undefined;
  const ex = entry?.exchange;
  const rs = (entry?.response ?? ex?.response?.body ?? null) as OrderResponse | null;
  const rq = (entry?.request ?? null) as Partial<OrderRequest> | null;
  const pax = rs?.passengers?.length ? rs.passengers : rq?.passengers ?? [];
  const c = useMemo(() => paxCounts(pax), [pax]);
  const booked = useMemo(() => (rs?.routing ? toPricedOffer(rs as QteResponse, { adultNumber: c[0], childNumber: c[1], infantNumber: c[2] }) : null), [rs, c]);
  const hasOrder = !!(rs?.pnr || rs?.vendorOrderNumber);
  const active: View = view ?? (hasOrder ? 'order' : 'response');
  const text = useMemo(() => {
    if (!entry || active === 'order' || active === 'headers') return '';
    if (active === 'request') return prettyText(ex?.request.body) || JSON.stringify(entry.request, null, 2);
    return prettyText(ex?.response?.bodyText) || (entry.response ? JSON.stringify(entry.response, null, 2) : ex?.error ?? '(no response)');
  }, [entry, ex, active]);

  if (pending) return (
    <div className={r.page} role="status" aria-label="Placing the order">
      <ExchangeHead loading labels={ORDER_STATUS_LABELS} />
      <Card className={p.skel}><Skeleton plain width="100%" height={14} /><Skeleton plain width="85%" height={14} /><Skeleton plain width="70%" height={14} /><Skeleton plain width="90%" height={14} /></Card>
    </div>
  );
  if (!entry) return (
    <Card className={`${r.empty} ${p.empty}`}><h2>No order result to show</h2><p className="muted">Place an order first.</p><Link to="/booking">Back to order</Link></Card>
  );

  const failed = !!rs && rs.status !== 0;
  const routing = rs?.routing;
  const tab = (v: View, label: string) => <button className={`chip ${active === v ? 'chip--active' : ''}`} aria-pressed={active === v} onClick={() => setView(v)}>{label}</button>;

  return (
    <div className={r.page}>
      <ExchangeHead label="Order" status={rs?.status} labels={ORDER_STATUS_LABELS} msg={rs?.msg ?? ex?.error} httpStatus={ex?.response?.status} durationMs={ex?.durationMs ?? entry.durationMs}
        stats={<>{rs?.pnr ? <>PNR <b className="mono">{rs.pnr}</b></> : null}{rs?.sessionId ? <>{rs?.pnr ? ' · ' : ''}session <span className="mono">{rs.sessionId}</span></> : null}</>}
        actions={<>
          {tab('order', 'Order')}{tab('response', 'Response')}{tab('request', 'Request')}{tab('headers', 'Headers / URL / timing')}
          <Link to="/booking" className="btn btn-sm">Back to order</Link>
        </>}>
        {failed && rs && ORDER_STATUS_HINTS[rs.status] && <div className="muted">{ORDER_STATUS_HINTS[rs.status]}</div>}
        {(rs?.errorCode || rs?.errorMsg) && <div className="muted">Supplier error {rs.errorCode ?? '-'}: {rs.errorMsg ?? '-'}</div>}
      </ExchangeHead>

      {(active === 'request' || active === 'response') && <Card><JsonView key={active + entry.id} text={text} /></Card>}
      {active === 'headers' && <Card><ExchangeMeta ex={ex} durationMs={entry.durationMs} at={entry.at} /></Card>}

      {active === 'order' && !hasOrder && (
        <Card className={p.empty}>
          <h2>{failed ? 'Order was not created' : 'Nothing to show'}</h2>
          <p className="muted">{failed ? `Order answered ${rs?.status} (${ORDER_STATUS_LABELS[rs?.status ?? -1] ?? 'unknown'}). See the Response tab for the raw body.` : 'The response has no PNR or vendorOrderNumber. See the Response tab for the raw body.'}</p>
        </Card>
      )}

      {active === 'order' && hasOrder && (
        <>
          <section className={`card ${p.selCard}`} aria-label="Order">
            <div className={b.pnrCard}>
              <div className={b.pnrItem}><span className={b.pnrKey}>PNR</span><span className={`${b.pnrVal} ${b.pnr}`}>{rs?.pnr || '-'}</span></div>
              <div className={b.pnrItem}><span className={b.pnrKey}>vendorOrderNumber</span><span className={b.pnrVal}>{rs?.vendorOrderNumber || '-'}{rs?.vendorOrderNumber && <CopyData text={rs.vendorOrderNumber} label="Copy vendorOrderNumber" />}</span></div>
              <div className={b.pnrItem}><span className={b.pnrKey}>orderNumber</span><span className={b.pnrVal}>{ex?.request.body?.match(/"orderNumber"\s*:\s*"?(\d+)/)?.[1] ?? String(rq?.orderNumber ?? '-')}</span></div>
              {rs?.maxSeats != null && <div className={b.pnrItem}><span className={b.pnrKey}>maxSeats</span><span className={b.pnrVal}>{rs.maxSeats}</span></div>}
              {failed && <span className="badge badge--danger">Not cancelled: status {rs?.status}</span>}
            </div>
            {booked && (
              <div className={p.selTop}>
                <div className={r.offerDirs}>{booked.directions.map((d) => <DirectionSummary key={d.dir} d={d} showLayover />)}</div>
                <div className={p.selPrice}>
                  <span className={p.priceLabel}>Order total</span>
                  <div className={p.fareRow}><div className={`${r.priceNum} ${p.fare}`}>{money(booked.total, booked.currency)}</div></div>
                  <span className={p.paxNote}>{c[0]} ADT · {c[1]} CHD · {c[2]} INF</span>
                </div>
              </div>
            )}
            {routing && (
              <div className={p.resFacts}>
                <span className={`badge ${r.pill}`}>validating {routing.validatingCarrier ? airlineLabel(routing.validatingCarrier, airlineMap) : '-'}</span>
                <span className={`badge ${r.pill}`}>product {routing.productType || '-'}</span>
                <span className={`badge ${r.pill}`}>fare basis {routing.fareBasis || '-'}</span>
                <span className={`badge ${r.pill}`}>tag {routing.tag || '-'}</span>
              </div>
            )}
          </section>

          <Card>
            <div className="stack">
              <div className="row"><b>Passengers</b>{rs?.orderContact && <span className="muted">Contact {rs.orderContact.name ?? '-'} · {rs.orderContact.email ?? '-'} · {rs.orderContact.mobile ?? '-'}</span>}</div>
              <div className={b.tableWrap}>
                <table className={b.paxTable}>
                  <thead><tr><th>#</th><th>Type</th><th>Name</th><th>Gender</th><th>Birthday</th><th>Nationality</th><th>Document</th><th>Expires</th></tr></thead>
                  <tbody>{pax.map((x, i) => (
                    <tr key={i}><td>{i + 1}</td><td>{paxCode(x.passengerType)}</td><td className="mono">{x.name}</td><td>{x.gender}</td><td>{fmtDate(x.birthday)}</td><td>{x.nationality}</td>
                      <td>{x.docNumber ? `${x.docType} ${x.docNumber} (${x.issueCountry})` : '-'}</td><td>{fmtDate(x.docExpiredAt) || '-'}</td></tr>
                  ))}</tbody>
                </table>
              </div>
            </div>
          </Card>

          {booked && (
            <div className={`card ${r.offer}`}>
              <div className={`${r.details} ${r.detailsOnly}`}>
                {booked.directions.map((d) => <DirectionBlock key={d.dir} d={d} />)}
                {booked.tickets.map((t, i) => <TicketDetails key={i} t={t} offer={booked} c={c} />)}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
