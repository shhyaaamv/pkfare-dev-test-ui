import { memo, useId, useMemo, useState, useSyncExternalStore } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { PASSENGER_TYPES, type SearchRequest, type SearchTicket } from '../../../types/search';
import { CopyIcon, ChevronDownIcon, PlaneTakeoffIcon, PlaneLandingIcon, ClockIcon, BriefcaseIcon } from '../../../assets/icons';
import { counts, fmtClock, fmtDate, fmtDur, money, ticketTotal, type Direction, type Offer } from './model';
import { setSelectedOffer, type SearchMeta } from '../../pricing/selectedOffer';
import { useAirlines, airlineLabel } from '../airlinesCache';
import s from './results.module.css';

let openId: string | null = null;
const subs = new Set<() => void>();
const setOpenId = (v: string | null) => { openId = v; subs.forEach((f) => f()); };
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
const getOpenId = () => openId;

/** Card last clicked: keeps its pricing arrow visible until another card is picked. */
let selId: string | null = null;
const selSubs = new Set<() => void>();
const setSelId = (v: string) => { if (selId === v) return; selId = v; selSubs.forEach((f) => f()); };
const subscribeSel = (f: () => void) => { selSubs.add(f); return () => { selSubs.delete(f); }; };

const ptName = (t: number) => PASSENGER_TYPES[t] ?? `PAX${t}`;
const dirName = (d: number) => (d === 1 ? 'Outbound' : d === 2 ? 'Return' : `Direction ${d}`);

function DirIcon({ dir }: { dir: number }) {
  const n = dirName(dir);
  return <span className={s.dirIcon} title={n} aria-label={n} role="img">{dir === 2 ? <PlaneLandingIcon size={18} /> : <PlaneTakeoffIcon size={18} />}</span>;
}

function Port({ code, term }: { code?: string; term?: string }) {
  return <div className={s.portCol}><span className={s.portCode2}>{code ?? '???'}</span><div className={s.dashLine} /><span className={s.portTerm2}>{term ? `Terminal ${term}` : 'Terminal -'}</span></div>;
}

export function DirectionBlock({ d }: { d: Direction }) {
  const airlineMap = useAirlines();
  const first = d.legs[0]?.flight; const last = d.legs[d.legs.length - 1]?.flight;
  return (
    <div className={`${s.dir} ${s.dirGroup}`}>
      <div className={s.dirHead}>
        <span className={s.dirName}><DirIcon dir={d.dir} /> {dirName(d.dir)}</span>
        <span className="mono">{first?.depAirport ?? '???'} → {last?.arrAirport ?? '???'}</span>
        <span className="muted">{fmtDate(first?.depTime)} · {fmtDur(d.durationMin)} · {d.stops === 0 ? 'Non-stop' : `${d.stops} stop${d.stops > 1 ? 's' : ''}`}</span>
      </div>
      {d.legs.map((l, i) => {
        const f = l.flight;
        return (
          <div key={`${l.ref.flightRefNum}-${i}`}>
            {i > 0 && <div className={s.layover}>Layover {fmtDur(d.layovers[i - 1])} at {f?.depAirport ?? '?'}</div>}
            <div className={s.seg}>
              <div className={s.times}><b>{fmtClock(f?.depTime)}</b><span className="muted">{fmtDate(f?.depTime)}</span></div>
              <div className={s.portWrap}><span className={s.portIcon} aria-hidden="true"><PlaneTakeoffIcon size={16} /></span><Port code={f?.depAirport} term={f?.depTerminal} /></div>
              <div className={s.mid}>
                <span className="mono" title={f ? airlineLabel(f.marketingCarrier, airlineMap) : undefined}>{f ? `${f.marketingCarrier}${f.flightNumber}` : `ref ${l.ref.flightRefNum} (missing)`}</span>
                <span className={s.dashDur}>{fmtDur(f?.duration ?? 0)}</span>
                <div className={s.segMeta}>
                  <span className="badge">{l.ref.cabinClass ?? '-'} / {l.ref.rbd ?? '-'}</span>
                  <span className="muted">{l.ref.seatCount ?? '?'} seats</span>
                  {f?.codeShare && <span className="badge badge--info">codeshare {f.operatingCarrier}{f.operatingFlightNumber ?? ''}</span>}
                  {f?.aircraftCode && <span className="muted">{f.aircraftCode}</span>}
                  {f?.stops?.length ? <span className="muted">via {f.stops.map((x) => x.stopAirport ?? '?').join(',')}</span> : null}
                </div>
              </div>
              <div className={s.portWrap}><Port code={f?.arrAirport} term={f?.arrTerminal} /><span className={s.portIcon} aria-hidden="true"><PlaneLandingIcon size={16} /></span></div>
              <div className={`${s.times} ${s.timesEnd}`}><b>{fmtClock(f?.arrTime)}</b><span className="muted">{fmtDate(f?.arrTime)}</span></div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function DirectionSummary({ d, showLayover = false }: { d: Direction; showLayover?: boolean }) {
  const first = d.legs[0]?.flight; const last = d.legs[d.legs.length - 1]?.flight;
  const via = d.legs.slice(1).map((l) => l.flight?.depAirport ?? '?').join(', ');
  const stopsTxt = d.stops === 0 ? 'Non-stop' : `${d.stops} stop${d.stops > 1 ? 's' : ''}${via ? ` (${via})` : ''}`;
  const endCol = (t?: string) => <span className={s.sumTime}><b>{fmtClock(t)}</b><span className={`muted ${s.sumDate}`}>{fmtDate(t)}</span></span>;
  return (
    <div className={s.sum}>
      <span className={s.sumCode}>{first?.depAirport ?? '???'}</span>
      {endCol(first?.depTime)}
      <span className={s.sumPlane} aria-hidden="true"><PlaneTakeoffIcon size={16} /></span>
      <div className={`${s.dashLine} ${s.dashA}`} />
      <div className={s.sumMid}>
        <span className={s.dashDur}>{fmtDur(d.durationMin)}</span>
        <span className={`muted ${s.sumStops}`}>{stopsTxt}</span>
        {showLayover && d.layovers.length > 0 && <span className={s.sumLay} title={`Layover at ${d.legs.slice(1).map((l) => l.flight?.depAirport ?? '?').join(', ')}`}><ClockIcon size={12} /> Layover {d.layovers.map(fmtDur).join(', ')}</span>}
      </div>
      <div className={`${s.dashLine} ${s.dashB}`} />
      <span className={s.sumPlane} aria-hidden="true"><PlaneLandingIcon size={16} /></span>
      {endCol(last?.arrTime)}
      <span className={s.sumCode}>{last?.arrAirport ?? '???'}</span>
    </div>
  );
}

export function TicketDetails({ t, offer, c }: { t: SearchTicket; offer: Offer; c: Record<number, number> }) {
  const airlineMap = useAirlines();
  const cur = t.currency ?? offer.currency;
  const bag = (t.freeBaggageList ?? []);
  const dirs = new Map(offer.directions.map((d) => [d.dir, d]));
  return (
    <div className={`${s.ticket} ${s.section}`}>
      <div className={s.ticketHead}>
        <b>Ticket {t.ticketSeq}</b>
        <span className="badge">{t.validatingCarrier ? airlineLabel(t.validatingCarrier, airlineMap) : '?'}</span>
        <span className="muted">Fare basis <span className="mono">{t.fareBasis ?? '-'}</span> · {t.productType ?? '-'}</span>{t.tag ? <span className={`badge ${s.pill}`}>tag {t.tag}</span> : null}
        <span className="muted">Issue within {t.ticketIssueTime ?? '-'} min</span>
        <span className="muted">Covers: {offer.directions.flatMap((d) => d.legs.filter((l) => l.ref.ticketSeq === t.ticketSeq).map((l) => `${l.flight?.depAirport ?? '?'}-${l.flight?.arrAirport ?? '?'}`)).join(', ') || '-'}</span>
      </div>
      <div className={`table-wrap ${s.tblWrap}`}><table className={`table ${s.tbl}`}>
        <thead><tr><th>Pax</th><th>Fare</th><th>Tax</th><th>Total / pax</th><th>Count</th><th>Subtotal</th></tr></thead>
        <tbody>
          {(t.priceList ?? []).map((p, i) => {
            const n = c[p.passengerType] ?? 0; const per = (p.fare ?? 0) + (p.tax ?? 0);
            return <tr key={i} style={n === 0 ? { opacity: 0.55 } : undefined}><td>{ptName(p.passengerType)}</td><td>{money(p.fare ?? 0, cur)}</td><td>{money(p.tax ?? 0, cur)}</td><td>{money(per, cur)}</td><td>{n}</td><td>{money(per * n, cur)}</td></tr>;
          })}
          </tbody>
        <tfoot><tr><td colSpan={5}><b>Ticket total</b></td><td><b>{money(ticketTotal(t, c), cur)}</b></td></tr></tfoot>
      </table></div>
      <h4 className={s.sub}><BriefcaseIcon size={14} /> Baggage</h4>
      {bag.length === 0 ? <p className="muted">No baggage info.</p> : (
        <div className={`table-wrap ${s.tblWrap}`}><table className={`table ${s.tbl}`}>
          <thead><tr><th>Dir</th><th>Seg</th><th>Pax</th><th>Checked</th><th>Carry-on</th></tr></thead>
          <tbody>{bag.map((b, i) => (
            <tr key={i}><td>{dirName(b.travelDirection)}{dirs.has(b.travelDirection) ? '' : ' ?'}</td><td>{b.flightSeq}</td><td>{ptName(b.passengerType)}</td>
              <td>{b.baggagePiece ?? 0} pc / {b.baggageWeight ?? 0} kg</td>
              <td>{b.carryOnPiece ?? 0} pc / {b.carryOnWeight ?? 0} kg{b.carryOnSize?.length ? ` (${b.carryOnSize.join('x')} cm)` : ''}</td></tr>
          ))}</tbody>
        </table></div>
      )}
      <div className={`${s.condGrid} ${s.section}`}>
      <div>
      <h4 className={s.sub}>Refund conditions</h4>
      {(t.refundInfoList ?? []).length === 0 ? <p className="muted">None.</p> : (t.refundInfoList ?? []).map((r, i) => (
        <ul key={i} className={s.conds}><li><b>{ptName(r.passengerType)}</b> (type {r.refundType})</li>
          {(r.conditionList ?? []).map((cd, j) => <li key={j}>{cd.start === '-1' ? 'any time' : `${cd.start}-${cd.end}${cd.unit}`}: {cd.refundable ? `refundable, fee ${money(cd.refundFee ?? 0, cd.currency ?? cur)}` : 'non-refundable'}</li>)}</ul>
      ))}
      </div>
      <div>
      <h4 className={s.sub}>Change conditions</h4>
      {(t.changeInfoList ?? []).length === 0 ? <p className="muted">None.</p> : (t.changeInfoList ?? []).map((r, i) => (
        <ul key={i} className={s.conds}><li><b>{ptName(r.passengerType)}</b> (type {r.changeType})</li>
          {(r.conditionList ?? []).map((cd, j) => <li key={j}>{cd.start === '-1' ? 'any time' : `${cd.start}-${cd.end}${cd.unit}`}: {cd.changeable ? `changeable, fee ${money(cd.changeFee ?? 0, cd.currency ?? cur)}` : 'not changeable'}</li>)}</ul>
      ))}
      </div>
      </div>
      {(t.otherFareRules ?? []).length > 0 && <div className={s.section}>
        <h4 className={s.sub}>Other fare rules</h4>
        {(t.otherFareRules ?? []).map((r, i) => <div key={i}><b>{ptName(r.passengerType)}</b><ul className={s.conds}>{(r.detail ?? []).map((d, j) => <li key={j}>{d}</li>)}</ul></div>)}
      </div>}
    </div>
  );
}

export const OfferCard = memo(function OfferCard({ offer, request, meta, index, cheapest = false }: { offer: Offer; request?: Partial<SearchRequest> | null; meta: SearchMeta; index: number; cheapest?: boolean }) {
  const airlineMap = useAirlines();
  const nav = useNavigate();
  const id = useId();
  const open = useSyncExternalStore(subscribe, () => openId === id, () => false);
  const selected = useSyncExternalStore(subscribeSel, () => selId === id, () => false);
  const setOpen = (v: boolean) => { if (v) setOpenId(id); else if (openId === id) setOpenId(null); };
  const [copied, setCopied] = useState(false);
  const offerRef = typeof offer.raw.data === 'string' ? offer.raw.data : '';
  const copyId = () => {
    if (!offerRef) return;
    void navigator.clipboard.writeText(offerRef).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); });
  };
  const goPricing = () => { setSelectedOffer({ offer, request: request ?? null, search: meta, cheapest }); nav('/pricing'); };
  const hasLayover = offer.directions.some((d) => d.layovers.length > 0);
  const c = useMemo(() => counts(request), [request]);
  const paxTxt = (() => {
    const n = Object.values(c).reduce((a, b) => a + b, 0);
    const parts = Object.entries(c).filter(([, v]) => v > 0).map(([k, v]) => `${v} ${ptName(Number(k))}`);
    return `${n} passenger${n === 1 ? '' : 's'}${parts.length ? ` (${parts.join(', ')})` : ''}`;
  })();
  const flow = offer.directions.flatMap((d) => {
    const fl = d.legs.map((l) => l.flight);
    return [fl[0]?.depAirport ?? '???', ...fl.map((f) => f?.arrAirport ?? '???')];
  }).join(' → ');
  return (
    <motion.article layout="position" data-offer className={`${s.offerWrap} ${selected ? s.offerSel : ''} ${open ? s.offerOpen : ''}`} onClick={() => setSelId(id)}
      initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
      transition={{ delay: Math.min(index, 12) * 0.04, duration: 0.3, layout: { duration: 0.3 } }}>
      <span className={s.carrierTab}>{offer.carriers.map((c) => airlineLabel(c, airlineMap)).join(' + ') || '-'}{cheapest && <span className={`badge badge--success ${s.cheapTag}`}>Cheapest</span>}{hasLayover && <span className={s.layTag} title="Has layover" aria-label="Has layover" role="img"><ClockIcon size={12} /> Layover</span>}</span>
      <div className={`card ${s.offer}`}>
      {!open && (
        <div className={s.offerTop}>
          <div className={s.offerDirs}>{offer.directions.length ? offer.directions.map((d) => <DirectionSummary key={d.dir} d={d} />) : <p className="muted">No flight references on this offer.</p>}</div>
          <div className={s.price}>
            <div className={`${s.priceNum} ${cheapest ? s.cheapPrice : ''}`}>{money(offer.total, offer.currency)}</div>
            <button className="btn btn-sm btn-ghost" aria-expanded={open} onClick={() => setOpen(true)}>
              <ChevronDownIcon size={14} /> Details
            </button>
          </div>
        </div>
      )}
      {open && (
        <div className={`${s.details} ${s.detailsOnly}`}>
          <div className={s.hideRow}>
            <div className={s.summaryBar}>
              <span>{paxTxt}</span>
              <span className={`mono ${s.flow}`}>{flow}</span>
              <button className="btn btn-sm btn-ghost" disabled={!offerRef} title={offerRef || 'data missing from offer'} onClick={copyId}>
                <CopyIcon size={14} /> {copied ? 'Copied' : 'Copy data'}
              </button>
            </div>
            <div className={s.hideRight}>
              <button className="btn btn-sm btn-ghost" aria-expanded={open} onClick={() => setOpen(false)}>
                <span style={{ display: 'inline-flex', transform: 'rotate(180deg)' }}><ChevronDownIcon size={14} /></span> Hide details
              </button>
              <b className={`${s.summaryTotal} ${cheapest ? s.cheapPrice : ''}`}>{money(offer.total, offer.currency)}</b>
            </div>
          </div>
          {offer.directions.map((d) => <DirectionBlock key={d.dir} d={d} />)}
          {offer.tickets.length ? offer.tickets.map((t, i) => <TicketDetails key={i} t={t} offer={offer} c={c} />) : <p className="muted">No tickets.</p>}
          <div className={s.footMeta}>
            <span className={s.metaPills}><span className={`badge ${s.pill}`}>tag {offer.raw.tag || '-'}</span><span className={`badge ${s.pill}`}>threshold {offer.raw.threshold ?? '-'}</span></span>
            <span className={s.footBtns}>
              <button className={`btn btn-sm ${s.goAction}`} onClick={goPricing}>Select Offer</button>
            </span>
          </div>
        </div>
      )}
      </div>
      {!open && <button type="button" className={s.goBtn} aria-label="Select offer" onClick={goPricing}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg></button>}
    </motion.article>
  );
});
