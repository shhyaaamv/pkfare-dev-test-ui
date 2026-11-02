import { useAirlines, airlineLabel } from '../search/airlinesCache';
import { isFailedExchange } from '../../api/httpClient';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { price, search } from '../../api';
import { PRICING_PATH } from '../../api/pricingApi';
import { useHistory, useSettings, useWarnings } from '../../context';
import { Card, Modal, useErrorDialog, useToast } from '../../components/ui';
import { CheckIcon, ChevronDownIcon, CodeIcon, RefreshIcon, WarningIcon } from '../../assets/icons';
import { validateAgainstSchema, validateSearchSemantics } from '../../utils/validateAgainstSchema';
import { STATUS_LABELS, type SearchRequest } from '../../types/search';
import { QTE_RESPONSE_SCHEMA, type QteRequest } from '../../types/pricing';
import { CopyData } from './CopyData';
import { RequestPreview } from '../search/components/RequestPreview';
import { PassengerCounter, paxSummary } from '../search/components/PassengerCounter';
import { DirectionBlock, DirectionSummary, TicketDetails } from '../search/results/OfferCard';
import { ExchangeHead, SearchRequestLine } from '../search/results/ExchangeHead';
import { JsonView } from '../search/results/JsonView';
import { buildOffers, counts, money, type Offer } from '../search/results/model';
import { buildQteRequest, defaultQteForm, missingLegs, newReferenceId, validateQte, type QteForm } from './buildQte';
import { buildOfferRaw } from './offerRaw';
import { setPendingPricing } from './pendingPricing';
import { findSameItinerary } from './sameItinerary';
import { setSelectedOffer, useSelectedOffer, type SelectedOffer } from './selectedOffer';
import s from '../search/search.module.css';
import r from '../search/results/results.module.css';
import p from './pricing.module.css';

const rise = (i: number) => ({ initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, transition: { delay: i * 0.08, duration: 0.4, ease: [0.16, 1, 0.3, 1] as const } });

/** "COK-DXB RT" style label for history. */
const offerLabel = (o: Offer, tripType: string): string => {
  const d = o.directions[0];
  const a = d?.legs[0]?.flight?.depAirport; const b = d?.legs[d.legs.length - 1]?.flight?.arrAirport;
  return `${a && b ? `${a}-${b}` : 'Offer'} ${tripType === '2' ? 'RT' : 'OW'}`;
};

function PricingEditor({ sel }: { sel: SelectedOffer }) {
  const airlineMap = useAirlines();
  const { offer, request: searchRq, search: meta, cheapest } = sel;
  const navigate = useNavigate();
  const toast = useToast();
  const showError = useErrorDialog();
  const { settings } = useSettings();
  const { add, setActiveId } = useHistory();
  const { setWarnings } = useWarnings();
  const [form, setForm] = useState<QteForm>(() => defaultQteForm(searchRq, settings.vendorCode));
  const [rawMode, setRawMode] = useState(false);
  const [rawText, setRawText] = useState('');
  const [skipValidation, setSkipValidation] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [rawOfferOpen, setRawOfferOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [advOpen, setAdvOpen] = useState(false);

  const patch = (x: Partial<QteForm>) => setForm((f) => ({ ...f, ...x }));
  const request = useMemo(() => buildQteRequest(offer, form), [offer, form]);
  const errors = useMemo(() => validateQte(request), [request]);
  const hasErrors = Object.keys(errors).length > 0;
  const shown = showErrors && !skipValidation ? errors : {};
  const fieldErrorCount = Object.keys(shown).filter((k) => k !== 'routing' && k !== 'tripType').length;
  const json = JSON.stringify(request, null, 2);
  const missing = missingLegs(offer);
  const data = typeof offer.raw.data === 'string' ? offer.raw.data : '';
  const party = useMemo(() => { const c = counts(searchRq); return c[0] + c[1] + c[2] > 0 ? c : { 0: 1, 1: 0, 2: 0 }; }, [searchRq]);
  const searched = { adultNumber: party[0], childNumber: party[1], infantNumber: party[2] };
  const paxChanged = !!searchRq && (form.adultNumber !== party[0] || form.childNumber !== party[1] || form.infantNumber !== party[2]);
  const rawOfferText = useMemo(() => JSON.stringify(buildOfferRaw(offer, meta), null, 2), [offer, meta]);
  const flow = offer.directions.flatMap((d) => { const fl = d.legs.map((l) => l.flight); return [fl[0]?.depAirport ?? '???', ...fl.map((f) => f?.arrAirport ?? '???')]; }).join(' → ');

  const submit = async () => {
    setShowErrors(true);
    if (!rawMode && hasErrors && !skipValidation) {
      if (Object.keys(errors).some((k) => k !== 'routing' && k !== 'tripType')) setAdvOpen(true);
      toast('Fix the highlighted fields first', 'error'); return;
    }
    const body: QteRequest | string = rawMode ? rawText : request;
    let rq: unknown = body;
    if (typeof body === 'string') { try { rq = JSON.parse(body); } catch { rq = { raw: body }; } }
    setPendingPricing({ request: rq });
    navigate('/pricing/results');
    const ex = await price(body);
    if (isFailedExchange(ex)) { setPendingPricing(null); showError('Pricing request failed', ex.error ?? 'Request failed', ex.request); navigate('/pricing'); return; }
    const rs = ex.response?.body ?? null;
    setWarnings(rs && rs.status === 0 ? validateAgainstSchema(rs, QTE_RESPONSE_SCHEMA) : []);
    const e = add({ service: 'pricing', label: rawMode ? 'Raw request' : offerLabel(offer, request.tripType), durationMs: ex.durationMs, request: rq, response: ex.response?.body ?? null, exchange: ex });
    setActiveId(e.id);
    setPendingPricing(null);
  };

  /** Re-runs the search with the passenger counts from this form, then re-selects the same itinerary in the new results. */
  const refreshSearch = async () => {
    if (!searchRq || refreshing) return;
    setRefreshing(true);
    const body = { ...searchRq, adultNumber: form.adultNumber, childNumber: form.childNumber, infantNumber: form.infantNumber } as SearchRequest;
    const ex = await search(body);
    setRefreshing(false);
    if (isFailedExchange(ex)) { showError('Search refresh failed', ex.error ?? 'Request failed', ex.request); return; }
    const rs = ex.response?.body ?? null;
    setWarnings([...validateAgainstSchema(rs), ...validateSearchSemantics(rs)]);
    const e = add({ service: 'search', label: `${body.depCity}-${body.arrCity} ${body.fromDate} ${body.tripType === '2' ? 'RT' : 'OW'}`, durationMs: ex.durationMs, request: body, response: rs, exchange: ex });
    setActiveId(e.id);
    if (!rs || rs.status !== 0) { toast(`Search failed: ${rs ? `${rs.status} ${rs.msg}` : 'no parsed response'}`, 'error'); return; }
    const offers = buildOffers(rs, body);
    const match = findSameItinerary(offers, offer);
    if (!match) { toast(`Search refreshed (${offers.length} offers) but this itinerary is no longer offered`, 'error'); return; }
    setSelectedOffer({ offer: match, cheapest: offers.every((o) => o.total >= match.total), request: body, search: { status: rs.status, msg: rs.msg, httpStatus: ex.response?.status, durationMs: ex.durationMs, offers: offers.length, flights: rs.flightList?.length ?? 0 } });
    toast(`Search refreshed: fare is now ${money(match.total, match.currency)}`, 'success');
  };

  return (
    <div className={p.page}>
      <ExchangeHead label="Search" status={meta.status} labels={STATUS_LABELS} msg={meta.msg} httpStatus={meta.httpStatus} durationMs={meta.durationMs}
        stats={<><b>{meta.offers.toLocaleString()}</b> offers · <b>{meta.flights.toLocaleString()}</b> flights</>}
        actions={<><Link to="/search/results" className="btn btn-sm">Back to results</Link><Link to="/search" className="btn btn-sm">New search</Link></>}>
        <SearchRequestLine rq={searchRq} />
      </ExchangeHead>

      <h1 className={s.portalTitle}>Selected Offer</h1>

      <motion.section className={`card ${p.selCard}`} aria-label="Selected offer" {...rise(0)}>
        <div className={p.selHead}>
          <div className={p.carriers} aria-label="Carriers">
            {offer.carriers.length ? offer.carriers.map((c, i) => <span key={c} className={p.carrierWrap}>{i > 0 && <span className={p.carrierPlus}>+</span>}<span className={p.carrier}>{airlineLabel(c, airlineMap)}</span></span>) : <span className={p.carrier}>-</span>}
          </div>
          <div className={p.dataBox}>
            <span className={p.dataKey}>data</span>
            <code className={p.dataVal} title={data || 'data missing from offer'}>{data || '(missing)'}</code>
            <CopyData text={data} />
          </div>
          <div className={p.headActions}>
            <button type="button" className="btn btn-sm" onClick={() => setRawOfferOpen(true)} aria-haspopup="dialog"><CodeIcon size={14} /> Raw offer</button>
          </div>
        </div>

        <div className={p.selTop}>
          <div className={r.offerDirs}>{offer.directions.length ? offer.directions.map((d) => <DirectionSummary key={d.dir} d={d} showLayover />) : <p className="muted">No flight references on this offer.</p>}</div>
          <div className={p.selPrice}>
            <span className={p.priceLabel}>Search fare{paxChanged && <span className={p.priceWarn} title="Passengers changed: refresh search for the new fare" role="img" aria-label="Fare is for different passengers"><WarningIcon size={13} /></span>}</span>
            <div className={p.fareRow}>
              {cheapest && <span className="badge badge--success">Cheapest</span>}
              <div className={`${r.priceNum} ${p.fare} ${cheapest ? r.cheapPrice : ''}`}>{money(offer.total, offer.currency)}</div>
            </div>
            <span className={p.paxNote}>{paxSummary(searched)}</span>
          </div>
        </div>

        <div className={p.selSubmit}>
          <AnimatePresence initial={false}>
            {advOpen && (
              <motion.div key="adv" id="pricing-adv" className={p.adv} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>
                <span className={s.label}>Pricing request submission</span>
                <div className={p.subGrid}>
                  <PassengerCounter value={form} onChange={patch} error={shown.adultNumber ?? shown.childNumber ?? shown.infantNumber} />
                  <label className={s.field}><span className={s.label}>vendorCode</span>
                    <input className={`${s.input} ${shown.vendorCode ? s.invalid : ''}`} value={form.vendorCode} onChange={(e) => patch({ vendorCode: e.target.value })} />
                    {shown.vendorCode && <span className={s.err}>{shown.vendorCode}</span>}</label>
                  <label className={s.field}><span className={s.label}>cutOffTime (ms)</span>
                    <input className={`${s.input} ${shown.cutOffTime ? s.invalid : ''}`} type="number" value={form.cutOffTime} onChange={(e) => patch({ cutOffTime: Number(e.target.value) })} />
                    {shown.cutOffTime && <span className={s.err}>{shown.cutOffTime}</span>}</label>
                  <div className={p.refRow}>
                    <label className={`${s.field} ${p.ref}`}><span className={s.label}>referenceId</span>
                      <input className={`${s.input} ${shown.referenceId ? s.invalid : ''}`} value={form.referenceId} onChange={(e) => patch({ referenceId: e.target.value })} />
                      {shown.referenceId && <span className={s.err}>{shown.referenceId}</span>}</label>
                    <button type="button" className={p.refBtn} aria-label="Generate a new referenceId" title="New referenceId" onClick={() => patch({ referenceId: newReferenceId() })}><RefreshIcon size={18} /></button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          {paxChanged && (
            <div className={p.paxWarn} role="status">
              <WarningIcon size={18} />
              <span>Passengers differ from the search ({paxSummary(searched)}). The fare shown is for the searched passengers: refresh the search to get the new price.</span>
              <button type="button" className="btn btn-sm" onClick={refreshSearch} disabled={refreshing}>
                <span className={refreshing ? 'anim-spin' : undefined} style={{ display: 'inline-flex' }}><RefreshIcon size={14} /></span> {refreshing ? 'Searching…' : 'Refresh search'}
              </button>
            </div>
          )}
          {missing > 0 && <div className={p.notice} role="status"><WarningIcon size={16} />{missing} segment{missing > 1 ? 's are' : ' is'} missing from the search flightList and will not be sent.</div>}
          {(shown.routing || shown.tripType) && <span className={s.err} role="alert">{shown.routing ?? shown.tripType}</span>}
          <div className={s.submitRow}>
            <button type="button" className={s.ghostBtn} aria-expanded={advOpen} aria-controls="pricing-adv" onClick={() => setAdvOpen((v) => !v)}>
              Advanced{!advOpen && fieldErrorCount > 0 ? ' !' : ''} <span className={advOpen ? s.flip : undefined} style={{ display: 'inline-flex', verticalAlign: 'middle' }}><ChevronDownIcon size={14} /></span>
            </button>
            <span className={s.spacer} />
            <label className={s.switch}><input type="checkbox" checked={skipValidation} onChange={(e) => setSkipValidation(e.target.checked)} /> Send even if invalid</label>
            <button type="button" data-glow className={`${s.submit} ${p.priceBtn}`} onClick={submit} disabled={refreshing}><CheckIcon size={20} />Price Offer</button>
          </div>
        </div>
      </motion.section>

      <motion.section className={s.glass} {...rise(1)}>
        <RequestPreview endpoint={`POST ${PRICING_PATH}`} json={json} rawMode={rawMode} rawText={rawText} onRawText={setRawText}
          onToggleRaw={(on) => { setRawMode(on); if (on) setRawText(json); }} />
      </motion.section>

      <motion.section className={p.detailsSection} {...rise(2)}>
        <div className={`card ${r.offer}`}>
          <div className={`${r.details} ${r.detailsOnly}`}>
            <div className={r.hideRow}>
              <div className={r.summaryBar}>
                <b>Offer details</b>
                <span className={`mono ${r.flow}`}>{flow}</span>
                <span className={r.metaPills}><span className={`badge ${r.pill}`}>tag {offer.raw.tag || '-'}</span><span className={`badge ${r.pill}`}>threshold {offer.raw.threshold ?? '-'}</span></span>
              </div>
            </div>
            {offer.directions.map((d) => <DirectionBlock key={d.dir} d={d} />)}
            {offer.tickets.length ? offer.tickets.map((t, i) => <TicketDetails key={i} t={t} offer={offer} c={party} />) : <p className="muted">No tickets.</p>}
          </div>
        </div>
      </motion.section>

      <Modal open={rawOfferOpen} onClose={() => setRawOfferOpen(false)} className={p.rawModal} title="Selected offer: raw search data" actions={<CopyData text={rawOfferText} />}>
        <p className={p.note}>Search response reduced to this offer: status, msg, its shoppingResultList entry and only the flights it references.</p>
        <JsonView text={rawOfferText} />
      </Modal>
    </div>
  );
}

export function PricingPage() {
  const sel = useSelectedOffer();
  if (!sel) return (
    <Card className={`${r.empty} ${p.empty}`}>
      <h2>No offer selected</h2>
      <p className="muted">Pick an offer from the search results to price it.</p>
      <Link to="/search">Go to Search</Link>
    </Card>
  );
  return <PricingEditor sel={sel} />;
}
