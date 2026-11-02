import { useMemo, useState, type ReactNode } from 'react';
import { isFailedExchange } from '../../api/httpClient';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { placeOrder, ORDER_PATH } from '../../api';
import { useHistory, useSettings, useWarnings } from '../../context';
import { Card, Modal, useErrorDialog, useToast } from '../../components/ui';
import { ChevronDownIcon, CodeIcon, RefreshIcon, PaxTypeIcon, TicketIcon, UsersIcon, WarningIcon } from '../../assets/icons';
import { validateAgainstSchema } from '../../utils/validateAgainstSchema';
import { QTE_STATUS_LABELS } from '../../types/pricing';
import { ORDER_RESPONSE_SCHEMA } from '../../types/order';
import { RequestPreview } from '../search/components/RequestPreview';
import { ExchangeHead } from '../search/results/ExchangeHead';
import { DirectionSummary } from '../search/results/OfferCard';
import { JsonView } from '../search/results/JsonView';
import { money } from '../search/results/model';
import { airlineLabel, useAirlines } from '../search/airlinesCache';
import { CopyData } from '../pricing/CopyData';
import { toPricedOffer } from '../pricing/pricedOffer';
import { newReferenceId } from '../pricing/buildQte';
import { PAX_TYPES, buildOrderRequest, defaultOrderForm, departureDate, newOrderNumber, orderJson, paxCode, pricedCounts, validateOrder, type OrderForm, type PaxForm } from './buildOrder';
import { setPendingOrder, usePricedForOrder, type PricedForOrder } from './pricedForOrder';
import s from '../search/search.module.css';
import r from '../search/results/results.module.css';
import p from '../pricing/pricing.module.css';
import b from './booking.module.css';

const rise = (i: number) => ({ initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, transition: { delay: i * 0.08, duration: 0.4, ease: [0.16, 1, 0.3, 1] as const } });

/** Labelled form control with an inline error. */
function Field({ label, error, children, className }: { label: string; error?: string; children: ReactNode; className?: string }) {
  return <label className={`${s.field} ${className ?? ''}`}><span className={s.label}>{label}</span>{children}{error && <span className={s.err}>{error}</span>}</label>;
}

function OrderEditor({ priced }: { priced: PricedForOrder }) {
  const { request: qteRq, response: qteRs, meta } = priced;
  const airlineMap = useAirlines();
  const navigate = useNavigate();
  const toast = useToast();
  const showError = useErrorDialog();
  const { settings } = useSettings();
  const { add, setActiveId } = useHistory();
  const { setWarnings } = useWarnings();
  const [form, setForm] = useState<OrderForm>(() => defaultOrderForm(qteRq, qteRs, settings.vendorCode));
  const [rawMode, setRawMode] = useState(false);
  const [rawText, setRawText] = useState('');
  const [skipValidation, setSkipValidation] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [advOpen, setAdvOpen] = useState(false);
  const [rawQteOpen, setRawQteOpen] = useState(false);

  const offer = useMemo(() => toPricedOffer(qteRs, qteRq), [qteRs, qteRq]);
  const counts = useMemo(() => pricedCounts(qteRq), [qteRq]);
  const dep = useMemo(() => departureDate(qteRq, qteRs), [qteRq, qteRs]);
  const request = useMemo(() => buildOrderRequest(qteRq, qteRs, form), [qteRq, qteRs, form]);
  const errors = useMemo(() => validateOrder(request, form, counts, dep), [request, form, counts, dep]);
  const hasErrors = Object.keys(errors).length > 0;
  const shown = showErrors && !skipValidation ? errors : {};
  const ADV = ['vendorCode', 'referenceId', 'orderNumber', 'sessionId', 'cutOffTime', 'modifyTktNumType'];
  const advErrorCount = ADV.filter((k) => shown[k]).length;
  const json = useMemo(() => orderJson(request), [request]);
  const data = qteRs.routing?.data ?? '';
  const qteText = useMemo(() => JSON.stringify(qteRs, null, 2), [qteRs]);

  const patch = (x: Partial<OrderForm>) => setForm((f) => ({ ...f, ...x }));
  const patchContact = (x: Partial<OrderForm['contact']>) => setForm((f) => ({ ...f, contact: { ...f.contact, ...x } }));
  const patchPax = (i: number, x: Partial<PaxForm>) => setForm((f) => ({ ...f, passengers: f.passengers.map((px, k) => (k === i ? { ...px, ...x } : px)) }));
  const inp = (key: string) => `${s.input} ${shown[key] ? s.invalid : ''}`;

  const submit = async () => {
    setShowErrors(true);
    if (!rawMode && hasErrors && !skipValidation) {
      if (ADV.some((k) => errors[k])) setAdvOpen(true);
      toast('Fix the highlighted fields first', 'error'); return;
    }
    const body = rawMode ? rawText : json;
    let rq: unknown;
    try { rq = JSON.parse(body); } catch { rq = { raw: body }; }
    setPendingOrder({ request: rq });
    navigate('/booking/results');
    const ex = await placeOrder(body);
    if (isFailedExchange(ex)) { setPendingOrder(null); showError('Order request failed', ex.error ?? 'Request failed', ex.request); navigate('/booking'); return; }
    const rs = ex.response?.body ?? null;
    setWarnings(rs && rs.status === 0 ? validateAgainstSchema(rs, ORDER_RESPONSE_SCHEMA) : []);
    const e = add({ service: 'booking', label: rawMode ? 'Raw request' : `${priced.label} ${form.passengers.length} pax`, durationMs: ex.durationMs, request: rq, response: rs, exchange: ex });
    setActiveId(e.id);
    setPendingOrder(null);
  };

  return (
    <div className={p.page}>
      <ExchangeHead label="QTE" status={meta.status} labels={QTE_STATUS_LABELS} msg={meta.msg} httpStatus={meta.httpStatus} durationMs={meta.durationMs}
        stats={<>{qteRs.maxSeats != null && <><b>{qteRs.maxSeats}</b> seats · </>}session <span className="mono">{qteRs.sessionId || '-'}</span></>}
        actions={<><Link to="/pricing/results" className="btn btn-sm">Back to pricing result</Link><Link to="/search" className="btn btn-sm">New search</Link></>} />

      <h1 className={s.portalTitle}>Place Order</h1>

      <motion.section className={`card ${p.selCard}`} aria-label="Order request" {...rise(0)}>
        <div className={p.selHead}>
          <div className={p.carriers} aria-label="Carriers">
            {offer?.carriers.length ? offer.carriers.map((c, i) => <span key={c} className={p.carrierWrap}>{i > 0 && <span className={p.carrierPlus}>+</span>}<span className={p.carrier}>{airlineLabel(c, airlineMap)}</span></span>) : <span className={p.carrier}>-</span>}
          </div>
          <div className={p.dataBox}>
            <span className={p.dataKey}>data</span>
            <code className={p.dataVal} title={data || 'data missing from QTE response'}>{data || '(missing)'}</code>
            <CopyData text={data} />
          </div>
          <div className={p.headActions}>
            <button type="button" className="btn btn-sm" onClick={() => setRawQteOpen(true)} aria-haspopup="dialog"><CodeIcon size={14} /> QTE response</button>
          </div>
        </div>

        {offer && (
          <div className={p.selTop}>
            <div className={r.offerDirs}>{offer.directions.map((d) => <DirectionSummary key={d.dir} d={d} showLayover />)}</div>
            <div className={p.selPrice}>
              <span className={p.priceLabel}>Priced total</span>
              <div className={p.fareRow}><div className={`${r.priceNum} ${p.fare}`}>{money(offer.total, offer.currency)}</div></div>
              <span className={p.paxNote}>{counts[0]} ADT · {counts[1]} CHD · {counts[2]} INF</span>
            </div>
          </div>
        )}

        <div className={p.selSubmit}>
          <div className={b.block}>
            <div className={b.blockHead}><h2 className={b.blockTitle}>Contact</h2></div>
            <div className={p.subGrid}>
              <Field label="name" error={shown['contact.name']}><input className={inp('contact.name')} value={form.contact.name} onChange={(e) => patchContact({ name: e.target.value })} /></Field>
              <Field label="email" error={shown['contact.email']}><input className={inp('contact.email')} type="email" value={form.contact.email} onChange={(e) => patchContact({ email: e.target.value })} /></Field>
              <Field label="mobile" error={shown['contact.mobile']}><input className={inp('contact.mobile')} type="tel" value={form.contact.mobile} onChange={(e) => patchContact({ mobile: e.target.value })} /></Field>
            </div>
          </div>

          <div className={`${b.block} ${b.section}`}>
            <div className={b.blockHead}>
              <h2 className={b.blockTitle}>Passengers</h2>
              <span className="badge"><UsersIcon size={12} /> {form.passengers.length}</span>
              <span className="muted" style={{ fontSize: 'var(--fs-xs)' }}>Fixed by the priced offer. Dates are sent as YYYYMMDD.</span>
            </div>
            {shown.passengers && <span className={s.err} role="alert">{shown.passengers}</span>}
            <div className={b.paxList}>
              {form.passengers.map((px, i) => {
                const k = (f: string) => `pax.${i}.${f}`;
                const bad = Object.keys(shown).some((x) => x.startsWith(`pax.${i}.`));
                return (
                  <div key={i} className={`${b.paxCard} ${b[`pax${paxCode(px.passengerType)}`] ?? ''} ${bad ? b.paxBad : ''}`}>
                    <div className={b.paxHead}>
                      <span className={b.paxIcon} title={PAX_TYPES[px.passengerType]?.label}><PaxTypeIcon type={px.passengerType} size={16} /></span>
                      <span className={b.paxPtc}>{paxCode(px.passengerType)}</span>
                      <span className={b.paxKind}>{PAX_TYPES[px.passengerType]?.label} passenger</span>
                      <span className={b.paxMrz} title="Name as sent" aria-label="Name as sent">{request.passengers[i]?.name || '—'}</span>
                      <span className={b.paxNo}>No. {String(i + 1).padStart(2, '0')}</span>
                    </div>
                    <div className={b.paxBody}>
                      <section className={b.paxCol} aria-label={`Passenger ${i + 1} personal details`}>
                        <span className={b.paxColTitle}>Personal</span>
                        <div className={`${b.paxFields} ${b.paxPersonal}`}>
                          <Field label="last name" error={shown[k('lastName')]}><input className={inp(k('lastName'))} value={px.lastName} onChange={(e) => patchPax(i, { lastName: e.target.value })} /></Field>
                          <Field label="first / middle name" error={shown[k('firstName')]}><input className={inp(k('firstName'))} value={px.firstName} onChange={(e) => patchPax(i, { firstName: e.target.value })} /></Field>
                          <Field label="gender" error={shown[k('gender')]}>
                            <select className={inp(k('gender'))} value={px.gender} onChange={(e) => patchPax(i, { gender: e.target.value })}><option value="M">M · Male</option><option value="F">F · Female</option></select>
                          </Field>
                          <Field label="birthday" error={shown[k('birthday')]}><input className={inp(k('birthday'))} type="date" value={px.birthday} onChange={(e) => patchPax(i, { birthday: e.target.value })} /></Field>
                          <Field label="nationality" error={shown[k('nationality')]}><input className={inp(k('nationality'))} maxLength={2} value={px.nationality} onChange={(e) => patchPax(i, { nationality: e.target.value.toUpperCase() })} /></Field>
                        </div>
                      </section>
                      <section className={b.paxCol} aria-label={`Passenger ${i + 1} travel document`}>
                        <span className={b.paxColTitle}>Travel document</span>
                        <div className={`${b.paxFields} ${b.paxDoc}`}>
                          <Field label="doc type" error={shown[k('docType')]}>
                            <select className={inp(k('docType'))} value={px.docType} onChange={(e) => patchPax(i, { docType: e.target.value })}><option value="PP">PP · Passport</option><option value="O">O · Other</option></select>
                          </Field>
                          <Field label="doc number" error={shown[k('docNumber')]}><input className={inp(k('docNumber'))} maxLength={20} value={px.docNumber} placeholder="empty: no document" onChange={(e) => patchPax(i, { docNumber: e.target.value })} /></Field>
                          <Field label="doc expiry" error={shown[k('docExpiredAt')]}><input className={inp(k('docExpiredAt'))} type="date" value={px.docExpiredAt} onChange={(e) => patchPax(i, { docExpiredAt: e.target.value })} /></Field>
                          <Field label="issue country" error={shown[k('issueCountry')]}><input className={inp(k('issueCountry'))} maxLength={2} value={px.issueCountry} onChange={(e) => patchPax(i, { issueCountry: e.target.value.toUpperCase() })} /></Field>
                        </div>
                      </section>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <AnimatePresence initial={false}>
            {advOpen && (
              <motion.div key="adv" id="order-adv" className={`${p.adv} ${b.section}`} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>
                <span className={s.label}>Order request submission</span>
                <div className={p.subGrid}>
                  <Field label="vendorCode" error={shown.vendorCode}><input className={inp('vendorCode')} value={form.vendorCode} onChange={(e) => patch({ vendorCode: e.target.value })} /></Field>
                  <Field label="sessionId" error={shown.sessionId}><input className={inp('sessionId')} value={form.sessionId} onChange={(e) => patch({ sessionId: e.target.value })} /></Field>
                  <Field label="cutOffTime (ms)" error={shown.cutOffTime}><input className={inp('cutOffTime')} type="number" value={form.cutOffTime} onChange={(e) => patch({ cutOffTime: Number(e.target.value) })} /></Field>
                  <Field label="modifyTktNumType" error={shown.modifyTktNumType}>
                    <select className={inp('modifyTktNumType')} value={form.modifyTktNumType} onChange={(e) => patch({ modifyTktNumType: Number(e.target.value) })}><option value={0}>0 · Not allowed</option><option value={1}>1 · Allowed</option></select>
                  </Field>
                  <Field label="routing.tag"><input className={s.input} value={form.tag} onChange={(e) => patch({ tag: e.target.value })} /></Field>
                  <div className={p.refRow}>
                    <Field label="orderNumber" error={shown.orderNumber} className={p.ref}><input className={inp('orderNumber')} inputMode="numeric" value={form.orderNumber} onChange={(e) => patch({ orderNumber: e.target.value.trim() })} /></Field>
                    <button type="button" className={p.refBtn} aria-label="Generate a new orderNumber" title="New orderNumber" onClick={() => patch({ orderNumber: newOrderNumber() })}><RefreshIcon size={18} /></button>
                  </div>
                  <div className={p.refRow}>
                    <Field label="referenceId" error={shown.referenceId} className={p.ref}><input className={inp('referenceId')} value={form.referenceId} onChange={(e) => patch({ referenceId: e.target.value })} /></Field>
                    <button type="button" className={p.refBtn} aria-label="Generate a new referenceId" title="New referenceId" onClick={() => patch({ referenceId: newReferenceId() })}><RefreshIcon size={18} /></button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {(shown.routing || shown.tripType) && <span className={s.err} role="alert">{shown.routing ?? shown.tripType}</span>}
          <div className={p.notice} role="note"><WarningIcon size={16} />The order is held unpaid. Paid baggage and seats are not booked by the adapter: add passengerBaggages / passengerSeats via raw JSON only to test the rejection.</div>
          <div className={s.submitRow}>
            <button type="button" className={s.ghostBtn} aria-expanded={advOpen} aria-controls="order-adv" onClick={() => setAdvOpen((v) => !v)}>
              Advanced{!advOpen && advErrorCount > 0 ? ' !' : ''} <span className={advOpen ? s.flip : undefined} style={{ display: 'inline-flex', verticalAlign: 'middle' }}><ChevronDownIcon size={14} /></span>
            </button>
            <span className={s.spacer} />
            <label className={s.switch}><input type="checkbox" checked={skipValidation} onChange={(e) => setSkipValidation(e.target.checked)} /> Send even if invalid</label>
            <button type="button" data-glow className={`${s.submit} ${p.priceBtn}`} onClick={submit}><TicketIcon size={20} />Place Order</button>
          </div>
        </div>
      </motion.section>

      <motion.section className={s.glass} {...rise(1)}>
        <RequestPreview endpoint={`POST ${ORDER_PATH}`} json={json} rawMode={rawMode} rawText={rawText} onRawText={setRawText}
          onToggleRaw={(on) => { setRawMode(on); if (on) setRawText(json); }} />
      </motion.section>

      <Modal open={rawQteOpen} onClose={() => setRawQteOpen(false)} className={p.rawModal} title="Priced offer: QTE response" actions={<CopyData text={qteText} />}>
        <p className={p.note}>The QTE response this order is built from: routing.data, sessionId, segments and tag come from here.</p>
        <JsonView text={qteText} />
      </Modal>
    </div>
  );
}

export function BookingPage() {
  const priced = usePricedForOrder();
  if (!priced) return (
    <Card className={`${r.empty} ${p.empty}`}>
      <h2>No priced offer</h2>
      <p className="muted">Price an offer first, then use Place Order on the pricing result.</p>
      <Link to="/pricing/results">Go to pricing result</Link>
    </Card>
  );
  return <OrderEditor priced={priced} />;
}
