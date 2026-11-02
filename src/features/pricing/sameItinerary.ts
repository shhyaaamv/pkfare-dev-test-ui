import type { Offer } from '../search/results/model';

/** Flights of an offer as "EK531@202611202225>..|..." (one group per direction). Missing flights become "?<ref>". */
export const itineraryKey = (o: Offer): string =>
  o.directions.map((d) => d.legs.map((l) => (l.flight ? `${l.flight.marketingCarrier}${l.flight.flightNumber}@${l.flight.depTime}` : `?${l.ref.flightRefNum}`)).join('>')).join('|');

const fareKey = (o: Offer) => o.directions.map((d) => d.legs.map((l) => `${l.ref.cabinClass}/${l.ref.rbd}`).join(',')).join('|');

/**
 * Finds the offer in a fresh result list that flies the same itinerary as `target`.
 * Several fares can share one itinerary: prefer the same tag, then fare basis, then the same cabin/RBD.
 */
export function findSameItinerary(offers: Offer[], target: Offer): Offer | undefined {
  const key = itineraryKey(target);
  const tag = target.raw.tag; const basis = target.tickets[0]?.fareBasis; const fare = fareKey(target);
  let best: Offer | undefined; let bestScore = -1;
  for (const o of offers) {
    if (itineraryKey(o) !== key) continue;
    const score = (o.raw.tag === tag ? 4 : 0) + (o.tickets[0]?.fareBasis === basis ? 2 : 0) + (fareKey(o) === fare ? 1 : 0);
    if (score > bestScore) { best = o; bestScore = score; }
  }
  return best;
}
