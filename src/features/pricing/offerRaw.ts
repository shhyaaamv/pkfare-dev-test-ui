import type { SearchFlight, SearchResponse } from '../../types/search';
import type { Offer } from '../search/results/model';
import type { SearchMeta } from './selectedOffer';

/** The search response reduced to the selected offer: its shoppingResultList entry and only the flights it references. */
export function buildOfferRaw(offer: Offer, meta: Pick<SearchMeta, 'status' | 'msg'>): Partial<SearchResponse> {
  const flights = new Map<number, SearchFlight>();
  offer.directions.forEach((d) => d.legs.forEach((l) => { if (l.flight) flights.set(l.flight.flightRefNum, l.flight); }));
  return {
    status: meta.status, msg: meta.msg,
    shoppingResultList: [offer.raw],
    flightList: [...flights.values()].sort((a, b) => a.flightRefNum - b.flightRefNum),
  };
}
