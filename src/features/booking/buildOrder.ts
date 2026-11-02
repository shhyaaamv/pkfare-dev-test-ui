import type { QteRequest, QteResponse, QteResponseSegment, QteSegment } from '../../types/pricing';
import type { OrderContact, OrderPassenger, OrderRequest, OrderSegment } from '../../types/order';
import { DEFAULT_CUTOFF, newReferenceId } from '../pricing/buildQte';

export const PAX_TYPES = [{ type: 0, code: 'ADT', label: 'Adult' }, { type: 1, code: 'CHD', label: 'Child' }, { type: 2, code: 'INF', label: 'Infant' }] as const;
export const paxCode = (t: number) => PAX_TYPES.find((p) => p.type === t)?.code ?? String(t);

/** One passenger row of the form. Dates are ISO (YYYY-MM-DD) for the date inputs, converted to YYYYMMDD in the request. */
export interface PaxForm {
  passengerType: number; lastName: string; firstName: string; gender: string; birthday: string;
  nationality: string; docType: string; docNumber: string; docExpiredAt: string; issueCountry: string;
}
export interface OrderForm {
  vendorCode: string; referenceId: string; orderNumber: string; sessionId: string; cutOffTime: number; modifyTktNumType: number; tag: string;
  contact: OrderContact; passengers: PaxForm[];
}
/** Keys: top-level fields, `contact.<f>`, `pax.<i>.<f>`, plus `passengers` / `routing` / `tripType`. */
export type OrderErrors = Record<string, string>;

/** Random numeric string of n digits with no leading zero. */
const digits = (n: number): string => Array.from({ length: n }, (_, i) => (i === 0 ? 1 + Math.floor(Math.random() * 9) : Math.floor(Math.random() * 10))).join('');
/** 18 digit PKFARE-style order number (kept as a string: it exceeds Number.MAX_SAFE_INTEGER). */
export const newOrderNumber = (): string => digits(18);

const iso = (d: Date) => d.toISOString().slice(0, 10);
const shiftYears = (base: Date, years: number, days = 0) => { const d = new Date(base); d.setUTCFullYear(d.getUTCFullYear() + years); d.setUTCDate(d.getUTCDate() + days); return iso(d); };
/** YYYYMMDD[HHMM] -> Date (UTC midnight), or null. */
export const ymd = (s?: string): Date | null => {
  if (!s || !/^\d{8}/.test(s)) return null;
  const d = new Date(Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)));
  return d.getUTCMonth() === +s.slice(4, 6) - 1 ? d : null;
};
export const toYmd = (isoDate: string) => isoDate.replace(/-/g, '');

const NUM = ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE'];

/** Passenger counts the offer was priced for (QTE request), at least 1 adult. */
export const pricedCounts = (rq: Partial<QteRequest> | null | undefined): [number, number, number] => {
  const a = rq?.adultNumber ?? 0; const c = rq?.childNumber ?? 0; const i = rq?.infantNumber ?? 0;
  return a + c + i > 0 ? [a, c, i] : [1, 0, 0];
};

/** Segments to order: the QTE response's (re-priced), else the QTE request's. */
const segmentsOf = (rq: Partial<QteRequest> | null, rs: QteResponse | null) => {
  const from = rs?.routing?.fromSegments?.length ? rs.routing.fromSegments : rq?.routing?.fromSegments ?? [];
  const ret = rs?.routing?.fromSegments?.length ? rs.routing.retSegments ?? [] : rq?.routing?.retSegments ?? [];
  return { from: from as (QteResponseSegment | QteSegment)[], ret: ret as (QteResponseSegment | QteSegment)[] };
};

/** First departure date of the itinerary, used to default birthdays and document expiry. */
export const departureDate = (rq: Partial<QteRequest> | null, rs: QteResponse | null): Date => ymd(segmentsOf(rq, rs).from[0]?.depTime) ?? new Date();

export function defaultPassengers(rq: Partial<QteRequest> | null, rs: QteResponse | null): PaxForm[] {
  const dep = departureDate(rq, rs);
  const ages = [-30, -8, -1];
  const out: PaxForm[] = [];
  pricedCounts(rq).forEach((n, type) => {
    for (let k = 0; k < n; k++) out.push({
      passengerType: type, lastName: 'TEST', firstName: `${PAX_TYPES[type].label.toUpperCase()} ${NUM[k] ?? k + 1}`, gender: k % 2 ? 'F' : 'M',
      birthday: shiftYears(dep, ages[type], -k), nationality: 'IN', docType: 'PP', docNumber: `P${digits(7)}`, docExpiredAt: shiftYears(dep, 5), issueCountry: 'IN',
    });
  });
  return out;
}

/** Starting form from the priced offer. */
export function defaultOrderForm(rq: Partial<QteRequest> | null, rs: QteResponse | null, vendorCode: string): OrderForm {
  return {
    vendorCode: rq?.vendorCode || vendorCode, referenceId: newReferenceId(), orderNumber: newOrderNumber(), sessionId: rs?.sessionId ?? '',
    cutOffTime: typeof rq?.cutOffTime === 'number' ? rq.cutOffTime : DEFAULT_CUTOFF, modifyTktNumType: 0,
    tag: rs?.routing?.tag ?? rq?.routing?.tag ?? '',
    contact: { name: 'pkfare', email: 'test@example.com', mobile: '9999999999' },
    passengers: defaultPassengers(rq, rs),
  };
}

const truthy = (v: unknown) => v === true || (typeof v === 'string' && v.trim().toLowerCase() === 'true');
const toSegment = (s: QteResponseSegment | QteSegment, i: number, dir: number): OrderSegment => ({
  aircraftCode: s.aircraftCode, arrAirport: s.arrAirport, arrTime: s.arrTime, cabinClass: s.cabinClass, codeShare: truthy(s.codeShare),
  depAirport: s.depAirport, depTime: s.depTime, duration: String(s.duration ?? ''), flightNumber: s.flightNumber, marketingCarrier: s.marketingCarrier, rbd: s.rbd,
  operatingCarrier: s.operatingCarrier || s.marketingCarrier, operatingFlightNumber: s.operatingFlightNumber ?? s.flightNumber,
  travelDirection: String(s.travelDirection ?? dir), ...(s.stopAirport ? { stopAirport: s.stopAirport } : {}), flightSeq: String(i + 1),
});

const paxName = (p: PaxForm) => `${p.lastName.trim()}/${p.firstName.trim()}`.toUpperCase();

/** Priced offer + form -> Order request (field order follows ORDER_RQ.http). orderNumber stays a string here; see orderJson. */
export function buildOrderRequest(rq: Partial<QteRequest> | null, rs: QteResponse | null, form: OrderForm): Omit<OrderRequest, 'orderNumber'> & { orderNumber: string } {
  const { from, ret } = segmentsOf(rq, rs);
  return {
    contact: { ...form.contact },
    cutOffTime: form.cutOffTime,
    modifyTktNumType: form.modifyTktNumType,
    orderNumber: form.orderNumber,
    passengers: form.passengers.map((p): OrderPassenger => ({
      birthday: toYmd(p.birthday), docExpiredAt: toYmd(p.docExpiredAt), docNumber: p.docNumber.trim(), docType: p.docType, gender: p.gender,
      issueCountry: p.issueCountry.trim().toUpperCase(), name: paxName(p), nationality: p.nationality.trim().toUpperCase(), passengerType: p.passengerType,
    })),
    referenceId: form.referenceId,
    routing: {
      data: rs?.routing?.data ?? '',
      fromSegments: from.map((s, i) => toSegment(s, i, 1)),
      ...(ret.length ? { retSegments: ret.map((s, i) => toSegment(s, i, 2)) } : {}),
      ...(form.tag ? { tag: form.tag } : {}),
    },
    sessionId: form.sessionId,
    tripType: ret.length ? '2' : String(rq?.tripType ?? '1'),
    vendorCode: form.vendorCode,
  };
}

/** Pretty JSON with orderNumber written as a bare integer (an 18 digit number cannot round-trip through a JS number). */
export const orderJson = (rq: unknown): string =>
  JSON.stringify(rq, null, 2).replace(/^(\s*"orderNumber": )"(\d+)"/m, '$1$2');

const age = (birth: Date, at: Date) => {
  let a = at.getUTCFullYear() - birth.getUTCFullYear();
  if (at.getUTCMonth() < birth.getUTCMonth() || (at.getUTCMonth() === birth.getUTCMonth() && at.getUTCDate() < birth.getUTCDate())) a--;
  return a;
};
const NAME_PART = /^[A-Za-z]+( [A-Za-z]+)*$/;
const COUNTRY = /^[A-Z]{2}$/;

/** Mirrors order_schema.yaml required fields plus the adapter's passenger checks (OrderRQConverter). */
export function validateOrder(rq: ReturnType<typeof buildOrderRequest>, form: OrderForm, priced: [number, number, number], dep: Date): OrderErrors {
  const e: OrderErrors = {};
  if (!rq.vendorCode?.trim()) e.vendorCode = 'vendorCode is required';
  if (!rq.referenceId?.trim()) e.referenceId = 'referenceId is required';
  if (!/^[1-9]\d{0,18}$/.test(rq.orderNumber)) e.orderNumber = 'orderNumber must be a positive integer (max 19 digits)';
  if (!rq.sessionId?.trim()) e.sessionId = 'sessionId is required (QTE response sessionId)';
  if (!Number.isInteger(rq.cutOffTime) || rq.cutOffTime < 0) e.cutOffTime = 'cutOffTime must be whole milliseconds';
  if (rq.modifyTktNumType !== 0 && rq.modifyTktNumType !== 1) e.modifyTktNumType = 'Must be 0 or 1';
  if (!rq.contact.name.trim()) e['contact.name'] = 'Contact name is required';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rq.contact.email.trim())) e['contact.email'] = 'Enter a valid email';
  if (!/^\+?\d{5,20}$/.test(rq.contact.mobile.trim())) e['contact.mobile'] = 'Digits only (optional leading +)';
  if (rq.tripType !== '1' && rq.tripType !== '2') e.tripType = 'Trip type must be 1 or 2';
  if (!rq.routing.data) e.routing = 'routing.data is missing: the QTE response has no data';
  else if (!rq.routing.fromSegments.length) e.routing = 'routing.fromSegments is empty';

  const have = [0, 1, 2].map((t) => form.passengers.filter((p) => p.passengerType === t).length);
  if (have.some((n, t) => n !== priced[t])) e.passengers = `Passengers must match the priced offer: ${priced[0]} ADT, ${priced[1]} CHD, ${priced[2]} INF`;

  form.passengers.forEach((p, i) => {
    const k = (f: string) => `pax.${i}.${f}`;
    if (!NAME_PART.test(p.lastName.trim())) e[k('lastName')] = 'Letters and spaces only';
    if (!NAME_PART.test(p.firstName.trim())) e[k('firstName')] = 'Letters and spaces only';
    if (p.gender !== 'M' && p.gender !== 'F') e[k('gender')] = 'M or F';
    const b = ymd(toYmd(p.birthday));
    if (!b) e[k('birthday')] = 'Birthday is required';
    else if (b > dep) e[k('birthday')] = 'Birthday is after departure';
    else {
      const a = age(b, dep);
      if (p.passengerType === 0 && a < 12) e[k('birthday')] = `Adult must be 12+ at departure (is ${a})`;
      if (p.passengerType === 1 && (a < 2 || a > 11)) e[k('birthday')] = `Child must be 2-11 at departure (is ${a})`;
      if (p.passengerType === 2 && a >= 2) e[k('birthday')] = `Infant must be under 2 at departure (is ${a})`;
    }
    if (!COUNTRY.test(p.nationality.trim().toUpperCase())) e[k('nationality')] = '2-letter country code';
    if (!COUNTRY.test(p.issueCountry.trim().toUpperCase())) e[k('issueCountry')] = '2-letter country code';
    const doc = p.docNumber.trim();
    if (doc.length > 15) e[k('docNumber')] = 'Max 15 characters';
    if (doc) {
      if (p.docType !== 'PP' && p.docType !== 'O') e[k('docType')] = 'PP or O';
      const x = ymd(toYmd(p.docExpiredAt));
      if (!x) e[k('docExpiredAt')] = 'Expiry is required with a document';
      else if (x <= dep) e[k('docExpiredAt')] = 'Expires before departure';
    }
  });
  return e;
}
