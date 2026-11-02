import type { QteRequest, QteSegment } from '../../types/pricing';
import { counts, type Direction, type Leg, type Offer } from '../search/results/model';
import type { SearchRequest } from '../../types/search';

export interface QteForm { vendorCode: string; referenceId: string; cutOffTime: number; adultNumber: number; childNumber: number; infantNumber: number }
export type QteErrors = Partial<Record<keyof QteForm | 'tripType' | 'routing', string>>;

export const DEFAULT_CUTOFF = 28000;

/** 18 digit numeric correlation id, like the PKFARE sample. */
export const newReferenceId = (): string => {
  const d = Array.from({ length: 18 }, () => Math.floor(Math.random() * 10));
  d[0] = 1 + Math.floor(Math.random() * 9);
  return d.join('');
};

/** Starting form values from the search request the offer came from. */
export function defaultQteForm(request: Partial<SearchRequest> | null | undefined, vendorCode: string): QteForm {
  const c = counts(request);
  const none = c[0] + c[1] + c[2] === 0;
  return {
    vendorCode: request?.vendorCode || vendorCode, referenceId: newReferenceId(),
    cutOffTime: typeof request?.cutOffTime === 'number' ? request.cutOffTime : DEFAULT_CUTOFF,
    adultNumber: none ? 1 : c[0], childNumber: c[1], infantNumber: c[2],
  };
}

const toSegment = (l: Leg, dir: number): QteSegment | null => {
  const f = l.flight;
  if (!f) return null;
  const stops = (f.stops ?? []).map((x) => x.stopAirport).filter(Boolean).join('/');
  return {
    marketingCarrier: f.marketingCarrier, flightSeq: String(l.ref.flightSeq), depAirport: f.depAirport, depTime: f.depTime,
    arrAirport: f.arrAirport, arrTime: f.arrTime, duration: f.duration, rbd: l.ref.rbd, flightNumber: f.flightNumber,
    codeShare: !!f.codeShare, operatingCarrier: f.operatingCarrier || f.marketingCarrier,
    operatingFlightNumber: f.operatingFlightNumber ?? f.flightNumber, travelDirection: dir,
    aircraftCode: f.aircraftCode, cabinClass: l.ref.cabinClass, ...(stops ? { stopAirport: stops } : {}),
  };
};
const segmentsOf = (ds: Direction[]): QteSegment[] =>
  ds.flatMap((d) => d.legs.map((l) => toSegment(l, d.dir)).filter((s): s is QteSegment => s !== null));

/** Legs whose flightRefNum has no entry in the search flightList: they cannot be sent. */
export const missingLegs = (offer: Offer): number => offer.directions.reduce((n, d) => n + d.legs.filter((l) => !l.flight).length, 0);

/** Offer + form -> QTE request (field order follows the schema). */
export function buildQteRequest(offer: Offer, form: QteForm): QteRequest {
  const outbound = offer.directions.filter((d) => d.dir === 1);
  const inbound = offer.directions.filter((d) => d.dir !== 1);
  return {
    vendorCode: form.vendorCode, referenceId: form.referenceId, cutOffTime: form.cutOffTime,
    tripType: inbound.length ? '2' : '1',
    adultNumber: form.adultNumber, childNumber: form.childNumber, infantNumber: form.infantNumber,
    routing: { data: typeof offer.raw.data === 'string' ? offer.raw.data : '', fromSegments: segmentsOf(outbound), retSegments: segmentsOf(inbound), tag: offer.raw.tag ?? '' },
  };
}

/** Mirrors the required fields and ranges of qte_schema.yaml. */
export function validateQte(rq: QteRequest): QteErrors {
  const e: QteErrors = {};
  const int = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);
  if (!int(rq.adultNumber) || rq.adultNumber < 1 || rq.adultNumber > 9) e.adultNumber = 'Adults must be 1-9';
  if (!int(rq.childNumber) || rq.childNumber < 0 || rq.childNumber > 9) e.childNumber = 'Children must be 0-9';
  else if (!e.adultNumber && rq.adultNumber + rq.childNumber > 9) e.childNumber = 'Adults + children cannot exceed 9';
  if (!int(rq.infantNumber) || rq.infantNumber < 0 || rq.infantNumber > 9) e.infantNumber = 'Infants must be 0-9';
  else if (!e.adultNumber && rq.infantNumber > rq.adultNumber) e.infantNumber = 'Infants cannot exceed adults';
  if (!rq.vendorCode?.trim()) e.vendorCode = 'vendorCode is required';
  if (!rq.referenceId?.trim()) e.referenceId = 'referenceId is required';
  if (!int(rq.cutOffTime) || rq.cutOffTime < 0) e.cutOffTime = 'cutOffTime must be whole milliseconds';
  if (rq.tripType !== '1' && rq.tripType !== '2') e.tripType = 'Trip type must be 1 or 2';
  const r = rq.routing;
  if (!r?.data) e.routing = 'routing.data is missing: the offer has no "data" string';
  else if (!r.fromSegments?.length) e.routing = 'routing.fromSegments is empty';
  else if (rq.tripType === '2' && !r.retSegments?.length) e.routing = 'Round trip needs routing.retSegments';
  return e;
}
