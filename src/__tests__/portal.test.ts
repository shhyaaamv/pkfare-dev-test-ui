import { describe, it, expect } from 'vitest';
import { validateAgainstSchema, validateSearchSemantics } from '../utils/validateAgainstSchema';
import { isDateDisabled, pickDate, inRange } from '../features/search/components/dateRange';
import { defaultForm, validateForm, buildRequest, formFromRequest } from '../features/search/useSearchForm';
import { buildOffers, counts } from '../features/search/results/model';
import { fixtureResponse, fixtureRequest } from '../features/search/results/__fixtures__/sample';
import { isValidYYYYMMDD, offsetFromToday } from '../utils/dates';

const base = () => ({ ...defaultForm('V1'), fromDate: offsetFromToday(10), retDate: offsetFromToday(17) });

describe('validateAgainstSchema', () => {
  it('passes the fixture except nothing required', () => {
    expect(validateAgainstSchema({ status: 0, msg: 'ok', shoppingResultList: [], flightList: [] })).toEqual([]);
  });
  it('reports missing top-level and nested fields with paths', () => {
    const w = validateAgainstSchema({ status: 0, shoppingResultList: [{ flightRefList: [{ flightRefNum: 1 }], ticketList: [{}] }] });
    const paths = w.map((x) => x.path);
    expect(paths).toContain('$.msg');
    expect(paths).toContain('$.flightList');
    expect(paths).toContain('$.shoppingResultList[0].data');
    expect(paths).toContain('$.shoppingResultList[0].flightRefList[0].rbd');
    expect(paths).toContain('$.shoppingResultList[0].ticketList[0].fareBasis');
  });
  it('treats null as missing and non-object as error', () => {
    expect(validateAgainstSchema({ status: null, msg: '', shoppingResultList: [], flightList: [] }).map((x) => x.path)).toEqual(['$.status']);
    expect(validateAgainstSchema(null)[0].path).toBe('$');
    expect(validateAgainstSchema({ status: 0, msg: '', shoppingResultList: {}, flightList: [] })[0].path).toBe('$.shoppingResultList');
  });
});
describe('validateSearchSemantics', () => {
  it('flags long msg, dangling refs and bad data', () => {
    const w = validateSearchSemantics({ msg: 'x'.repeat(64), flightList: [{ flightRefNum: 1 }],
      shoppingResultList: [{ data: 123, ticketList: [{ ticketSeq: 1 }], flightRefList: [{ flightRefNum: 2, ticketSeq: 3 }] }] });
    expect(w.map((x) => x.path)).toEqual(['$.msg', '$.shoppingResultList[0].flightRefList[0].flightRefNum', '$.shoppingResultList[0].flightRefList[0].ticketSeq', '$.shoppingResultList[0].data']);
  });
  it('is quiet for a good response', () => {
    expect(validateSearchSemantics({ msg: 'ok', flightList: [], shoppingResultList: [] })).toEqual([]);
  });
});
describe('dateRange', () => {
  const o = { today: '20261101', tripType: '2' as const, fromDate: '20261110', retDate: '', picking: 'ret' as const };
  it('disables past and, when picking return, days before departure', () => {
    expect(isDateDisabled('20261031', o)).toBe(true);
    expect(isDateDisabled('20261109', o)).toBe(true);
    expect(isDateDisabled('20261110', o)).toBe(false);
    expect(isDateDisabled('20261109', { ...o, picking: 'from' })).toBe(false);
    expect(isDateDisabled('20261109', { ...o, tripType: '1' })).toBe(false);
  });
  it('pickDate flows', () => {
    expect(pickDate('20261120', { ...o, tripType: '1' })).toMatchObject({ fromDate: '20261120', retDate: '', done: true });
    expect(pickDate('20261120', { ...o, picking: 'from', retDate: '20261115' })).toMatchObject({ retDate: '', next: 'ret', done: false });
    expect(pickDate('20261120', o)).toMatchObject({ fromDate: '20261110', retDate: '20261120', done: true });
    expect(inRange('20261112', '20261110', '20261120')).toBe(true);
  });
});
describe('useSearchForm validate/buildRequest (Postman cases)', () => {
  it('valid default', () => expect(validateForm(base())).toEqual({}));
  it.each([
    ['adultNumber 0', { adultNumber: 0 }, 'adultNumber'],
    ['adultNumber 10', { adultNumber: 10 }, 'adultNumber'],
    ['child negative', { childNumber: -1 }, 'childNumber'],
    ['infant > adult', { infantNumber: 2 }, 'infantNumber'],
    ['depCity not IATA', { depCity: 'COCHIN' }, 'depCity'],
    ['arrCity missing', { arrCity: '' }, 'arrCity'],
    ['tripType 3', { tripType: '3' as any }, 'tripType'],
    ['fromDate missing', { fromDate: '' }, 'fromDate'],
    ['fromDate wrong format', { fromDate: '2026-12-01' }, 'fromDate'],
    ['round trip no retDate', { retDate: '' }, 'retDate'],
    ['ret before from', { fromDate: '20261210', retDate: '20261201' }, 'retDate'],
    ['blank vendor', { vendorCode: ' ' }, 'vendorCode'],
  ])('%s', (_n, patch, key) => expect(Object.keys(validateForm({ ...base(), ...patch }))).toContain(key));
  it('one-way ignores retDate and omits it', () => {
    const f = { ...base(), tripType: '1' as const, retDate: '' };
    expect(validateForm(f)).toEqual({});
    expect(buildRequest(f)).not.toHaveProperty('retDate');
  });
  it('buildRequest uppercases and matches Postman shape; round trips', () => {
    const f = { ...base(), depCity: 'cok', arrCity: 'dxb', adultNumber: 2, childNumber: 1, infantNumber: 1 };
    const rq = buildRequest(f);
    expect(rq).toMatchObject({ depCity: 'COK', arrCity: 'DXB', cutOffTime: 28000, returnTagPrice: 'Y', tag: '', tripType: '2', vendorCode: 'V1' });
    expect(formFromRequest(rq, base())).toMatchObject({ depCity: 'COK', adultNumber: 2, retDate: f.retDate });
  });
  it('date helpers', () => { expect(isValidYYYYMMDD('20260231')).toBe(false); expect(isValidYYYYMMDD('20260228')).toBe(true); });
});
describe('results model', () => {
  const offers = buildOffers(fixtureResponse, fixtureRequest);
  it('joins flights and groups by direction', () => {
    expect(offers).toHaveLength(62);
    expect(offers[0].directions.map((d) => d.dir)).toEqual([1, 2]);
    expect(offers[0].directions[0].legs[0].flight?.flightNumber).toBe(531);
    const conn = offers[60];
    expect(conn.directions[0].legs.map((l) => l.ref.flightSeq)).toEqual([1, 2]);
    expect(conn.directions[0].layovers[0]).toBe(175);
    expect(conn.directions[0].stops).toBe(2);
  });
  it('totals use pax counts', () => {
    expect(counts(fixtureRequest)).toEqual({ 0: 2, 1: 1, 2: 1 });
    expect(offers[0].total).toBeCloseTo(2 * (300 + 120.5) + (225 + 120.5) + (30 + 20));
  });
  it('survives dangling refs / missing tickets', () => {
    const o = offers[61];
    expect(o.directions[0].legs[0].flight).toBeUndefined();
    expect(o.total).toBe(0);
    expect(buildOffers(null)).toEqual([]);
  });
});
