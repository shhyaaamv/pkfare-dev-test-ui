import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useHistory } from '../../context';
import { useResponseModified } from '../../context/ResponseModifiedContext';
import { useWarnings } from '../../context/WarningsContext';
import { validateAgainstSchema } from '../../utils/validateAgainstSchema';
import { Card, Skeleton } from '../../components/ui';
import { TicketIcon, WarningIcon } from '../../assets/icons';
import { QTE_RESPONSE_SCHEMA, QTE_STATUS_LABELS, type QteRequest, type QteResponse } from '../../types/pricing';
import { ExchangeHead } from '../search/results/ExchangeHead';
import { JsonView } from '../search/results/JsonView';
import { ExchangeMeta } from '../search/results/ExchangeMeta';
import { DirectionBlock, DirectionSummary, TicketDetails } from '../search/results/OfferCard';
import { money } from '../search/results/model';
import { useAirlines, airlineLabel } from '../search/airlinesCache';
import { CopyData } from './CopyData';
import { usePendingPricing } from './pendingPricing';
import { useSelectedOffer } from './selectedOffer';
import { setPricedForOrder } from '../booking/pricedForOrder';
import { QTE_STATUS_HINTS, priceDelta, qteCounts, toPricedOffer } from './pricedOffer';
import r from '../search/results/results.module.css';
import p from './pricing.module.css';
import s from '../search/search.module.css';

type View = 'priced' | 'response' | 'request' | 'headers';

const prettyText = (t?: string): string => { if (!t) return ''; try { return JSON.stringify(JSON.parse(t), null, 2); } catch { return t; } };
const paxLine = (rq?: Partial<QteRequest> | null) => `${rq?.adultNumber ?? 0} ADT · ${rq?.childNumber ?? 0} CHD · ${rq?.infantNumber ?? 0} INF`;

/** Result of a QTE exchange: structured priced offer, plus the raw response and request. */
export function PricingResultsPage() {
  const history = useHistory();
  const pending = usePendingPricing();
  const selected = useSelectedOffer();
  const airlineMap = useAirlines();
  const [view, setView] = useState<View | null>(null);
  const found = history.activeId ? history.get(history.activeId) : undefined;
  // Coming back from the order flow the active entry is an order: fall back to the latest pricing exchange.
  const entry = found?.service === 'pricing' ? found : history.forService('pricing')[0];
  const navigate = useNavigate();
  const ex = entry?.exchange;
  const origRs = (entry?.response ?? ex?.response?.body ?? null) as QteResponse | null;
  const original = useMemo(() => (!entry ? '' : prettyText(ex?.response?.bodyText) || (entry.response ? JSON.stringify(entry.response, null, 2) : ex?.error ?? '(no response)')), [entry, ex]);

  // Response editing: the edited JSON replaces the server response for every view on this page (not in history).
  const { setWarnings } = useWarnings();
  const { setModified } = useResponseModified();
  const [edited, setEdited] = useState<{ id: string; text: string; rs: QteResponse } | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const live = edited && entry && edited.id === entry.id ? edited : null;
  const isModified = !!live && live.text !== original;
  const rs = live ? live.rs : origRs;
  useEffect(() => { setEditing(false); setEditError(null); }, [entry?.id]);
  useEffect(() => { setModified(isModified); }, [isModified, setModified]);
  useEffect(() => () => setModified(false), [setModified]);
  const revalidate = (r: QteResponse | null) => setWarnings(r && r.status === 0 ? validateAgainstSchema(r, QTE_RESPONSE_SCHEMA) : []);
  const startEdit = () => { setDraft(live?.text ?? original); setEditError(null); setEditing(true); };
  const cancelEdit = () => { setEditing(false); setEditError(null); };
  const doneEdit = () => {
    if (!entry) return;
    let parsed: unknown;
    try { parsed = JSON.parse(draft); } catch (e) { setEditError(`Invalid JSON: ${e instanceof Error ? e.message : String(e)}`); return; }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) { setEditError('The QTE response must be a JSON object'); return; }
    const text = JSON.stringify(parsed, null, 2);
    setEdited({ id: entry.id, text, rs: parsed as QteResponse }); setEditing(false); setEditError(null); revalidate(parsed as QteResponse);
  };
  const revert = () => { setEdited(null); setEditing(false); setEditError(null); revalidate(origRs); };
  const rq = (entry?.request ?? null) as Partial<QteRequest> | null;
  const priced = useMemo(() => (rs?.status === 0 ? toPricedOffer(rs, rq) : null), [rs, rq]);
  const delta = useMemo(() => priceDelta(priced, selected?.offer), [priced, selected]);
  const active: View = view ?? (priced ? 'priced' : 'response');
  const text = useMemo(() => {
    if (!entry || active === 'priced' || active === 'headers') return '';
    if (active === 'request') return prettyText(ex?.request.body) || JSON.stringify(entry.request, null, 2);
    return live?.text ?? original;
  }, [entry, ex, active, live, original]);

  if (pending) return (
    <div className={r.page} role="status" aria-label="Pricing the offer">
      <ExchangeHead loading labels={QTE_STATUS_LABELS} />
      <Card className={p.skel}><Skeleton plain width="100%" height={14} /><Skeleton plain width="85%" height={14} /><Skeleton plain width="70%" height={14} /><Skeleton plain width="90%" height={14} /></Card>
    </div>
  );
  if (!entry) return (
    <Card className={`${r.empty} ${p.empty}`}><h2>No pricing result to show</h2><p className="muted">Price an offer first.</p><Link to="/pricing">Back to pricing</Link></Card>
  );

  const routing = rs?.routing;
  const c = qteCounts(rq);
  const data = routing?.data ?? '';
  const failed = !!rs && rs.status !== 0;
  /** Hands the priced offer (edited response included) to the order page. */
  const placeOrder = () => {
    if (!rs) return;
    setPricedForOrder({ request: rq, response: rs, label: entry.label, meta: { status: rs.status, msg: rs.msg, httpStatus: ex?.response?.status, durationMs: ex?.durationMs ?? entry.durationMs } });
    navigate('/booking');
  };
  const tab = (v: View, label: string) => <button className={`chip ${active === v ? 'chip--active' : ''}`} aria-pressed={active === v} onClick={() => setView(v)}>{label}</button>;

  return (
    <div className={r.page}>
      <ExchangeHead label="QTE" status={rs?.status} labels={QTE_STATUS_LABELS} msg={rs?.msg ?? ex?.error} httpStatus={ex?.response?.status} durationMs={ex?.durationMs ?? entry.durationMs}
        stats={<>{rs?.maxSeats !== undefined && rs?.maxSeats !== null ? <><b>{rs.maxSeats}</b> seats</> : null}{rs?.sessionId ? <>{rs?.maxSeats !== undefined && rs?.maxSeats !== null ? ' · ' : ''}session <span className="mono">{rs.sessionId}</span></> : null}</>}
        actions={<>
          {tab('priced', 'Priced offer')}{tab('response', 'Response')}{tab('request', 'Request')}{tab('headers', 'Headers / URL / timing')}
          <Link to="/pricing" className="btn btn-sm">Back to pricing</Link>
        </>}>
        {failed && rs && QTE_STATUS_HINTS[rs.status] && <div className="muted">{QTE_STATUS_HINTS[rs.status]}</div>}
        {(rs?.errorCode || rs?.errorMsg) && <div className="muted">Supplier error {rs.errorCode ?? '-'}: {rs.errorMsg ?? '-'}</div>}
      </ExchangeHead>

      {active === 'request' && <Card><JsonView key={active + entry.id} text={text} /></Card>}
      {active === 'headers' && <Card><ExchangeMeta ex={ex} durationMs={entry.durationMs} at={entry.at} /></Card>}

      {active === 'response' && (
        <Card>
          <div className="stack">
            <div className="row">
              <span className="muted">{isModified ? 'Edited response: the Priced offer view and warnings use it.' : 'Raw QTE response'}</span>
              <span className={r.spacer}>
                {editing ? <>
                  <button className="btn btn-sm btn-primary" onClick={doneEdit}>Done</button>
                  <button className="btn btn-sm" style={{ background: 'var(--error)', color: '#fff', borderColor: 'transparent' }} onClick={cancelEdit}>Cancel</button>
                </> : <button className="btn btn-sm" onClick={startEdit} disabled={!ex?.response}>Edit</button>}
                {isModified && <button className="btn btn-sm" onClick={revert}>Revert</button>}
              </span>
            </div>
            {editing ? <>
              <textarea className={`code-block mono ${editError ? 'is-invalid' : ''}`} rows={24} spellCheck={false} aria-label="Edit QTE response" aria-invalid={!!editError} value={draft} onChange={(e) => setDraft(e.target.value)} />
              {editError && <div className="field__error" role="alert">{editError}</div>}
            </> : <JsonView key={active + entry.id + (isModified ? ':edited' : '')} text={text} />}
          </div>
        </Card>
      )}

      {active === 'priced' && !priced && (
        <Card className={p.empty}>
          <h2>{failed ? 'Offer was not priced' : 'Nothing to show'}</h2>
          <p className="muted">{failed ? `QTE answered ${rs?.status} (${QTE_STATUS_LABELS[rs?.status ?? -1] ?? 'unknown'}). See the Response tab for the raw body.` : 'The response has no routing or segments. See the Response tab for the raw body.'}</p>
        </Card>
      )}

      {active === 'priced' && priced && (
        <>
          <section className={`card ${p.selCard}`} aria-label="Priced offer">
            <div className={p.selHead}>
              <div className={p.carriers} aria-label="Carriers">
                {priced.carriers.map((cr, i) => <span key={cr} className={p.carrierWrap}>{i > 0 && <span className={p.carrierPlus}>+</span>}<span className={p.carrier}>{airlineLabel(cr, airlineMap)}</span></span>)}
              </div>
              <div className={p.dataBox}>
                <span className={p.dataKey}>data</span>
                <code className={p.dataVal} title={data || 'data missing from response'}>{data || '(missing)'}</code>
                <CopyData text={data} />
              </div>
            </div>
            <div className={p.selTop}>
              <div className={r.offerDirs}>{priced.directions.map((d) => <DirectionSummary key={d.dir} d={d} showLayover />)}</div>
              <div className={p.selPrice}>
                <span className={p.priceLabel}>Priced total</span>
                <div className={p.fareRow}>
                  {delta && <span className={`badge ${delta.kind === 'same' ? 'badge--success' : delta.kind === 'up' ? 'badge--danger' : 'badge--info'}`}
                    title={selected ? `Search fare ${money(selected.offer.total, selected.offer.currency)}` : undefined}>
                    {delta.kind === 'same' ? 'Same as search' : `${delta.diff > 0 ? '+' : '-'}${money(Math.abs(delta.diff), priced.currency)} (${delta.pct > 0 ? '+' : ''}${delta.pct.toFixed(1)}%) vs search`}
                  </span>}
                  <div className={`${r.priceNum} ${p.fare}`}>{money(priced.total, priced.currency)}</div>
                </div>
                <span className={p.paxNote}>{paxLine(rq)}</span>
              </div>
            </div>
            {!delta && selected && selected.offer.currency !== priced.currency && (
              <div className={`${p.notice} ${p.resNotice}`} role="status"><WarningIcon size={16} />Currency differs from search ({selected.offer.currency} vs {priced.currency}): totals cannot be compared.</div>
            )}
            <div className={p.resFacts}>
              <span className={`badge ${r.pill}`}>validating {routing?.validatingCarrier ? airlineLabel(routing.validatingCarrier, airlineMap) : '-'}</span>
              <span className={`badge ${r.pill}`}>product {routing?.productType || '-'}</span>
              <span className={`badge ${r.pill}`}>fare basis {routing?.fareBasis || '-'}</span>
              <span className={`badge ${r.pill}`}>tag {routing?.tag || '-'}</span>
              {routing?.eligibility ? <span className={`badge ${r.pill}`}>eligibility {routing.eligibility}</span> : null}
            </div>
            <div className={p.selSubmit}>
              <div className={s.submitRow}>
                <span className={p.note}>{isModified ? 'The order will be built from the edited response.' : 'Book this priced offer: enter passengers and contact on the next page.'}</span>
                <span className={s.spacer} />
                <button type="button" data-glow className={`${s.submit} ${p.priceBtn}`} onClick={placeOrder}><TicketIcon size={20} />Place Order</button>
              </div>
            </div>
          </section>

          <div className={`card ${r.offer}`}>
            <div className={`${r.details} ${r.detailsOnly}`}>
              {priced.directions.map((d) => <DirectionBlock key={d.dir} d={d} />)}
              {priced.tickets.map((t, i) => <TicketDetails key={i} t={t} offer={priced} c={c} />)}
              {(routing?.note || routing?.penalty) && (
                <div className={r.section}>
                  {routing.note && <p><b>Note</b> {routing.note}</p>}
                  {routing.penalty && <p><b>Penalty</b> {routing.penalty}</p>}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
