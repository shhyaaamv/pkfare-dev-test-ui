import { describe, it, expect } from 'vitest';
import qteSample from '../features/pricing/__fixtures__/qteResponse.json';
import type { QteRequest, QteResponse } from '../types/pricing';
import { buildOrderRequest, defaultOrderForm, departureDate, orderJson, pricedCounts, validateOrder } from '../features/booking/buildOrder';

const qteRs = qteSample as unknown as QteResponse;
const qteRq: Partial<QteRequest> = { vendorCode: 'PKV', cutOffTime: 20, tripType: '1', adultNumber: 1, childNumber: 1, infantNumber: 1 };
const counts = pricedCounts(qteRq);
const dep = departureDate(qteRq, qteRs);
const setup = () => { const form = defaultOrderForm(qteRq, qteRs, 'V1'); return { form, rq: buildOrderRequest(qteRq, qteRs, form) }; };

describe('defaultOrderForm', () => {
  it('takes vendor, cutoff, sessionId and one passenger per priced traveler', () => {
    const { form } = setup();
    expect([form.vendorCode, form.cutOffTime, form.sessionId]).toEqual(['PKV', 20, qteRs.sessionId]);
    expect(form.passengers.map((p) => p.passengerType)).toEqual([0, 1, 2]);
    expect(form.orderNumber).toMatch(/^[1-9]\d{17}$/);
  });
  it('defaults pass validation', () => {
    const { form, rq } = setup();
    expect(validateOrder(rq, form, counts, dep)).toEqual({});
  });
});

describe('buildOrderRequest', () => {
  it('uses the QTE response routing with flightSeq, string travelDirection and boolean codeShare', () => {
    const { rq } = setup();
    expect(rq.routing.data).toBe(qteRs.routing?.data);
    expect(rq.routing.fromSegments.map((s) => s.flightSeq)).toEqual(['1', '2']);
    expect(rq.routing.fromSegments.every((s) => s.travelDirection === '1' && typeof s.codeShare === 'boolean')).toBe(true);
    expect(rq.routing.retSegments).toBeUndefined();
    expect(rq.tripType).toBe('1');
  });
  it('formats names and dates the PKFARE way', () => {
    const { rq } = setup();
    expect(rq.passengers[0].name).toBe('TEST/ADULT ONE');
    expect(rq.passengers[0].birthday).toMatch(/^\d{8}$/);
  });
  it('writes orderNumber as an exact bare integer', () => {
    const { rq } = setup();
    const json = orderJson({ ...rq, orderNumber: '917619098906119401' });
    expect(json).toContain('"orderNumber": 917619098906119401,');
  });
});

describe('validateOrder', () => {
  it('flags bad names, ages, countries and passenger counts', () => {
    const { form } = setup();
    const bad = { ...form, passengers: [{ ...form.passengers[0], lastName: 'O\'NEIL', nationality: 'IND' }, { ...form.passengers[2], birthday: '2015-01-01' }] };
    const e = validateOrder(buildOrderRequest(qteRq, qteRs, bad), bad, counts, dep);
    expect(e['pax.0.lastName']).toBeTruthy();
    expect(e['pax.0.nationality']).toBeTruthy();
    expect(e['pax.1.birthday']).toMatch(/Infant/);
    expect(e.passengers).toMatch(/1 ADT, 1 CHD, 1 INF/);
  });
  it('requires an expiry after departure only when a document is given', () => {
    const { form } = setup();
    const noDoc = { ...form, passengers: form.passengers.map((p) => ({ ...p, docNumber: '', docExpiredAt: '' })) };
    expect(validateOrder(buildOrderRequest(qteRq, qteRs, noDoc), noDoc, counts, dep)).toEqual({});
    const expired = { ...form, passengers: form.passengers.map((p) => ({ ...p, docExpiredAt: '2000-01-01' })) };
    expect(validateOrder(buildOrderRequest(qteRq, qteRs, expired), expired, counts, dep)['pax.0.docExpiredAt']).toBeTruthy();
  });
});
