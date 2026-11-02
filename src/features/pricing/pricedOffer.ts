import type { SearchFlight, SearchRequest, SearchResponse, SearchShoppingResult, SearchTicket } from '../../types/search';
import type { QteRequest, QteResponse, QteResponseSegment } from '../../types/pricing';
import { buildOffers, counts, ticketTotal, type Offer } from '../search/results/model';

const truthy = (v: unknown) => v === true || (typeof v === 'string' && v.trim().toLowerCase() === 'true');

/** Passenger counts of a QTE request, in the shape `counts()` / `ticketTotal()` expect. */
export const qteCounts = (rq: Partial<QteRequest> | null | undefined): Record<number, number> =>
  counts({ adultNumber: rq?.adultNumber, childNumber: rq?.childNumber, infantNumber: rq?.infantNumber } as Partial<SearchRequest>);

/**
 * Re-shapes a successful QTE response as a search `Offer` so the search result components (DirectionBlock, TicketDetails)
 * render it unchanged. The response has no flightSeq on segments, so the array order within a direction is used.
 * Returns null when the response has no routing or no segments.
 */
export function toPricedOffer(rs: QteResponse | null | undefined, rq: Partial<QteRequest> | null | undefined): Offer | null {
  const routing = rs?.routing;
  if (!routing) return null;
  const segs: QteResponseSegment[] = [...(routing.fromSegments ?? []), ...(routing.retSegments ?? [])];
  if (!segs.length) return null;
  const seq = new Map<number, number>();
  const flightList: SearchFlight[] = segs.map((s, i) => ({
    flightRefNum: i + 1, marketingCarrier: s.marketingCarrier, flightNumber: s.flightNumber, depAirport: s.depAirport, arrAirport: s.arrAirport,
    depTime: s.depTime, arrTime: s.arrTime, codeShare: truthy(s.codeShare), aircraftCode: s.aircraftCode, duration: s.duration,
    operatingCarrier: s.operatingCarrier, operatingFlightNumber: s.operatingFlightNumber,
    depTerminal: s.depTerminal, arrTerminal: s.arrTerminal,
    ...(s.stopAirport ? { stops: s.stopAirport.split('/').filter(Boolean).map((stopAirport) => ({ stopAirport })) } : {}),
  }));
  const ticket: SearchTicket = {
    ticketSeq: 1, validatingCarrier: routing.validatingCarrier ?? '', productType: routing.productType ?? '', currency: routing.currency ?? '',
    fareBasis: routing.fareBasis ?? '', tag: routing.tag ?? '', ticketIssueTime: 0,
    priceList: (routing.priceList ?? []).map((p) => ({ ...p, maxFare: p.fare })),
    freeBaggageList: routing.freeBaggageList ?? [], refundInfoList: routing.refundInfoList ?? [], changeInfoList: routing.changeInfoList ?? [],
    otherFareRules: routing.otherFareRules ?? [],
  };
  const raw: SearchShoppingResult = {
    data: routing.data ?? '', tag: routing.tag ?? '', threshold: 0, ticketList: [ticket],
    flightRefList: segs.map((s, i) => {
      const n = (seq.get(s.travelDirection) ?? 0) + 1;
      seq.set(s.travelDirection, n);
      return { flightRefNum: i + 1, travelDirection: s.travelDirection, flightSeq: n, ticketSeq: 1, cabinClass: s.cabinClass, rbd: s.rbd, seatCount: rs?.maxSeats ?? 0 };
    }),
  };
  const synthetic: SearchResponse = { status: rs?.status ?? 0, msg: rs?.msg ?? '', shoppingResultList: [raw], flightList };
  const [offer] = buildOffers(synthetic, { adultNumber: rq?.adultNumber, childNumber: rq?.childNumber, infantNumber: rq?.infantNumber } as Partial<SearchRequest>);
  return offer ?? null;
}

export interface PriceDelta { diff: number; pct: number; kind: 'same' | 'up' | 'down' }
/** Priced total vs the search fare. Null when the currencies differ or either total is missing. */
export function priceDelta(priced: Offer | null, searched: Offer | null | undefined): PriceDelta | null {
  if (!priced || !searched || !priced.currency || priced.currency !== searched.currency || !searched.total) return null;
  const diff = Math.round((priced.total - searched.total) * 100) / 100;
  return { diff, pct: (diff / searched.total) * 100, kind: diff === 0 ? 'same' : diff > 0 ? 'up' : 'down' };
}

/** Total of the priced ticket for the passengers of the request (same maths as the search total). */
export const pricedTotal = (offer: Offer, rq: Partial<QteRequest> | null | undefined): number =>
  offer.tickets.reduce((s, t) => s + ticketTotal(t, qteCounts(rq)), 0);

/** Human hint for a non-zero QTE status, shown under the status badge. */
export const QTE_STATUS_HINTS: Record<number, string> = {
  1: 'Fewer seats left than adults + children requested.',
  2: 'At least one segment has no seats left.',
  4: 'The adapter rejected the request (malformed JSON, passenger counts, trip type, segment fields).',
  5: 'Adapter exception while pricing.',
  7: 'Verteil did not answer in time.',
  111: 'Segments are repeated or depart before the previous one arrives.',
  201: 'Verteil returned no priced offer for this itinerary.',
  202: 'The priced offer has a missing or zero fare.',
};
