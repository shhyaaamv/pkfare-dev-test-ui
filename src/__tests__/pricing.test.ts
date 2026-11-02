import { describe, it, expect } from 'vitest';
import { buildOffers } from '../features/search/results/model';
import { fixtureRequest, fixtureResponse } from '../features/search/results/__fixtures__/sample';
import { buildQteRequest, defaultQteForm, missingLegs, newReferenceId, validateQte } from '../features/pricing/buildQte';

const offers = buildOffers(fixtureResponse, fixtureRequest);
const form = () => defaultQteForm(fixtureRequest, 'V1');

describe('defaultQteForm', () => {
  it('takes pax, vendor and cutoff from the search request', () => {
    const f = form();
    expect([f.adultNumber, f.childNumber, f.infantNumber, f.cutOffTime, f.vendorCode]).toEqual([2, 1, 1, 20, 'PKFARETESTCODE']);
    expect(f.referenceId).toMatch(/^[1-9]\d{17}$/);
  });
  it('falls back to 1 adult and the settings vendor when there is no search request', () => {
    const f = defaultQteForm(null, 'V1');
    expect([f.adultNumber, f.childNumber, f.infantNumber, f.vendorCode, f.cutOffTime]).toEqual([1, 0, 0, 'V1', 28000]);
  });
  it('generates distinct reference ids', () => { expect(newReferenceId()).not.toBe(newReferenceId()); });
});

describe('buildQteRequest', () => {
  const o = offers[0];
  const rq = buildQteRequest(o, form());
  it('orders the top-level keys like the schema and detects a round trip', () => {
    expect(Object.keys(rq)).toEqual(['vendorCode', 'referenceId', 'cutOffTime', 'tripType', 'adultNumber', 'childNumber', 'infantNumber', 'routing']);
    expect(rq.tripType).toBe('2');
  });
  it('carries the offer data and tag and splits outbound / return segments', () => {
    expect(rq.routing.data).toBe(o.raw.data);
    expect(rq.routing.tag).toBe(o.raw.tag);
    expect(rq.routing.fromSegments.map((s) => `${s.depAirport}-${s.arrAirport}`)).toEqual(['COK-DXB']);
    expect(rq.routing.retSegments.map((s) => `${s.depAirport}-${s.arrAirport}`)).toEqual(['DXB-COK']);
    expect(rq.routing.retSegments[0].travelDirection).toBe(2);
  });
  it('fills every required segment field', () => {
    const seg = rq.routing.fromSegments[0];
    expect(seg).toMatchObject({ marketingCarrier: 'EK', flightSeq: '1', depTime: '202611202225', arrTime: '202611210055', duration: 245, rbd: 'L', flightNumber: 531,
      codeShare: false, operatingCarrier: 'EK', operatingFlightNumber: 531, travelDirection: 1, aircraftCode: '77W', cabinClass: 'Y' });
    expect(seg).not.toHaveProperty('stopAirport');
  });
  it('uses operating carrier/number for codeshare and joins stopovers with /', () => {
    const r = buildOffers({ ...fixtureResponse, shoppingResultList: [{ ...o.raw, flightRefList: [3, 4].map((n, i) => ({ ...o.raw.flightRefList[0], flightRefNum: n, flightSeq: i + 1, travelDirection: 1 })) }] }, fixtureRequest)[0];
    const [a, b] = buildQteRequest(r, form()).routing.fromSegments;
    expect(a).toMatchObject({ marketingCarrier: 'AI', flightNumber: 934, codeShare: true, operatingCarrier: 'UK', operatingFlightNumber: 811 });
    expect(b.stopAirport).toBe('AUH');
    expect(b.flightSeq).toBe('2');
  });
  it('sends an empty retSegments for one way', () => {
    const ow = { ...o.raw, flightRefList: o.raw.flightRefList.filter((x) => x.travelDirection === 1) };
    const r = buildQteRequest(buildOffers({ ...fixtureResponse, shoppingResultList: [ow] }, fixtureRequest)[0], form());
    expect(r.tripType).toBe('1');
    expect(r.routing.retSegments).toEqual([]);
  });
  it('skips legs missing from flightList and counts them', () => {
    const bad = buildOffers({ ...fixtureResponse, flightList: fixtureResponse.flightList.filter((f) => f.flightRefNum !== 2) }, fixtureRequest)[0];
    expect(missingLegs(bad)).toBe(1);
    expect(missingLegs(o)).toBe(0);
    expect(buildQteRequest(bad, form()).routing.retSegments).toEqual([]);
  });
});

describe('validateQte', () => {
  const ok = () => buildQteRequest(offers[0], form());
  it('accepts a request built from a good offer', () => { expect(validateQte(ok())).toEqual({}); });
  it('checks passenger ranges', () => {
    expect(validateQte({ ...ok(), adultNumber: 0 }).adultNumber).toBeTruthy();
    expect(validateQte({ ...ok(), adultNumber: 10 }).adultNumber).toBeTruthy();
    expect(validateQte({ ...ok(), childNumber: -1 }).childNumber).toBeTruthy();
    expect(validateQte({ ...ok(), adultNumber: 8, childNumber: 2 }).childNumber).toMatch(/exceed 9/);
    expect(validateQte({ ...ok(), adultNumber: 1, infantNumber: 2 }).infantNumber).toMatch(/exceed adults/);
  });
  it('requires vendorCode, referenceId and a whole cutOffTime', () => {
    const e = validateQte({ ...ok(), vendorCode: ' ', referenceId: '', cutOffTime: 1.5 });
    expect(Object.keys(e).sort()).toEqual(['cutOffTime', 'referenceId', 'vendorCode']);
  });
  it('requires routing data, outbound segments and return segments for a round trip', () => {
    const r = ok();
    expect(validateQte({ ...r, routing: { ...r.routing, data: '' } }).routing).toMatch(/data/);
    expect(validateQte({ ...r, routing: { ...r.routing, fromSegments: [] } }).routing).toMatch(/fromSegments/);
    expect(validateQte({ ...r, routing: { ...r.routing, retSegments: [] } }).routing).toMatch(/retSegments/);
    expect(validateQte({ ...r, tripType: '1', routing: { ...r.routing, retSegments: [] } })).toEqual({});
    expect(validateQte({ ...r, tripType: '3' }).tripType).toBeTruthy();
  });
});

import { buildOfferRaw } from '../features/pricing/offerRaw';
import { findSameItinerary, itineraryKey } from '../features/pricing/sameItinerary';

describe('buildOfferRaw', () => {
  it('keeps status, msg, only this offer and only its flights', () => {
    const o = offers[0];
    const raw = buildOfferRaw(o, { status: 0, msg: 'success' });
    expect(Object.keys(raw)).toEqual(['status', 'msg', 'shoppingResultList', 'flightList']);
    expect(raw.shoppingResultList).toEqual([o.raw]);
    expect(raw.flightList!.map((f) => f.flightRefNum)).toEqual([1, 2]);
    expect(fixtureResponse.flightList.length).toBeGreaterThan(2);
  });
  it('lists a flight once even when two directions reuse it, and skips missing ones', () => {
    const o = buildOffers({ ...fixtureResponse, flightList: fixtureResponse.flightList.filter((f) => f.flightRefNum !== 2) }, fixtureRequest)[0];
    expect(buildOfferRaw(o, {}).flightList!.map((f) => f.flightRefNum)).toEqual([1]);
  });
});

describe('findSameItinerary', () => {
  const alt = (tag: string, fareBasis: string) => ({ ...offers[0].raw, tag, ticketList: offers[0].raw.ticketList.map((t) => ({ ...t, fareBasis })) });
  const other = { ...offers[0].raw, flightRefList: [{ ...offers[0].raw.flightRefList[0], flightRefNum: 3 }] };
  it('matches by flights, not by position or price', () => {
    const fresh = buildOffers({ ...fixtureResponse, shoppingResultList: [other, ...fixtureResponse.shoppingResultList.slice(0, 3).reverse()] }, fixtureRequest);
    const hit = findSameItinerary(fresh, offers[0]);
    expect(hit && itineraryKey(hit)).toBe(itineraryKey(offers[0]));
  });
  it('prefers the same tag, then fare basis, when several fares share the itinerary', () => {
    const target = buildOffers({ ...fixtureResponse, shoppingResultList: [alt('Value', 'AAA')] }, fixtureRequest)[0];
    const fresh = buildOffers({ ...fixtureResponse, shoppingResultList: [alt('Flex', 'AAA'), alt('Value', 'BBB'), alt('Value', 'AAA')] }, fixtureRequest);
    expect(findSameItinerary(fresh, target)?.key).toBe(2);
    expect(findSameItinerary(fresh.slice(0, 2), target)?.key).toBe(1);
  });
  it('returns undefined when the itinerary is gone', () => {
    expect(findSameItinerary(buildOffers({ ...fixtureResponse, shoppingResultList: [other] }, fixtureRequest), offers[0])).toBeUndefined();
  });
});

import qteSample from '../features/pricing/__fixtures__/qteResponse.json';
import { PRICING_PATH } from '../api/pricingApi';
import { priceDelta, pricedTotal, toPricedOffer } from '../features/pricing/pricedOffer';
import { validateAgainstSchema } from '../utils/validateAgainstSchema';
import { QTE_RESPONSE_SCHEMA, type QteResponse } from '../types/pricing';

const qteRs = qteSample as unknown as QteResponse;
const qteRq = { adultNumber: 1, childNumber: 0, infantNumber: 0 };

describe('QTE route', () => { it('posts to the connector /qte route', () => { expect(PRICING_PATH).toBe('/qte'); }); });

describe('toPricedOffer (PKFARE sample response)', () => {
  const o = toPricedOffer(qteRs, qteRq)!;
  it('turns the response into one outbound direction with both segments in order', () => {
    expect(o.directions).toHaveLength(1);
    expect(o.directions[0].legs.map((l) => `${l.flight?.marketingCarrier}${l.flight?.flightNumber}`)).toEqual(['NK2724', 'NK2116']);
    expect(o.directions[0].legs.map((l) => l.ref.flightSeq)).toEqual([1, 2]);
    expect(o.directions[0].legs[0].ref).toMatchObject({ cabinClass: 'Y', rbd: 'Q', seatCount: 1 });
  });
  it('maps the string codeShare to a boolean', () => { expect(o.directions[0].legs.every((l) => l.flight?.codeShare === false)).toBe(true); });
  it('keeps segment terminals', () => {
    const seg = { ...qteRs.routing!.fromSegments![0], depTerminal: '1', arrTerminal: 'B' };
    const t = toPricedOffer({ ...qteRs, routing: { ...qteRs.routing, fromSegments: [seg], retSegments: [] } }, qteRq)!;
    expect(t.directions[0].legs[0].flight).toMatchObject({ depTerminal: '1', arrTerminal: 'B' });
  });
  it('keeps the re-minted data token, ticket facts and totals', () => {
    expect(o.raw.data).toBe(qteRs.routing!.data);
    expect(o.tickets[0]).toMatchObject({ validatingCarrier: 'NK', productType: 'PRV', fareBasis: 'QNR;QNR', currency: 'USD' });
    expect(o.currency).toBe('USD');
    expect(pricedTotal(o, qteRq)).toBeCloseTo(224.12, 2);
    expect(o.total).toBeCloseTo(224.12, 2);
  });
  it('multiplies by passenger counts', () => { expect(toPricedOffer(qteRs, { ...qteRq, adultNumber: 2 })!.total).toBeCloseTo(448.24, 2); });
  it('numbers return segments from 1 per direction', () => {
    const seg = (n: number, dir: number) => ({ ...qteRs.routing!.fromSegments![0], flightNumber: n, travelDirection: dir });
    const rt = toPricedOffer({ ...qteRs, routing: { ...qteRs.routing, fromSegments: [seg(1, 1)], retSegments: [seg(2, 2), seg(3, 2)] } }, qteRq)!;
    expect(rt.directions.map((d) => d.legs.map((l) => l.ref.flightSeq))).toEqual([[1], [1, 2]]);
  });
  it('returns null for a failure response or when there are no segments', () => {
    expect(toPricedOffer({ status: 201, msg: 'No fare available' }, qteRq)).toBeNull();
    expect(toPricedOffer({ ...qteRs, routing: { ...qteRs.routing, fromSegments: [], retSegments: [] } }, qteRq)).toBeNull();
  });
});

describe('priceDelta', () => {
  const o = toPricedOffer(qteRs, qteRq)!;
  it('reports same / up / down against the search fare', () => {
    expect(priceDelta(o, o)!.kind).toBe('same');
    expect(priceDelta(o, { ...o, total: 200 })).toMatchObject({ kind: 'up', diff: 24.12 });
    expect(priceDelta(o, { ...o, total: 250 })!.kind).toBe('down');
  });
  it('is null when currencies differ or the search fare is missing', () => {
    expect(priceDelta(o, { ...o, currency: 'EUR' })).toBeNull();
    expect(priceDelta(o, null)).toBeNull();
  });
});

describe('QTE_RESPONSE_SCHEMA', () => {
  it('has no warnings for the PKFARE sample (null errorCode/errorMsg are allowed)', () => { expect(validateAgainstSchema(qteSample, QTE_RESPONSE_SCHEMA)).toEqual([]); });
  it('flags a missing priceList and segment field with JSON paths', () => {
    const bad = JSON.parse(JSON.stringify(qteSample));
    delete bad.routing.priceList; delete bad.routing.fromSegments[1].rbd;
    expect(validateAgainstSchema(bad, QTE_RESPONSE_SCHEMA).map((w) => w.path)).toEqual(['$.routing.priceList', '$.routing.fromSegments[1].rbd']);
  });
});
