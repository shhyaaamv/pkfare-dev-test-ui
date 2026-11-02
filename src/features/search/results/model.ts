import type { SearchFlight, SearchRequest, SearchResponse, SearchShoppingResult, SearchTicket, SearchFlightReference } from '../../../types/search';

export interface Leg { ref: SearchFlightReference; flight?: SearchFlight }
export interface Direction { dir: number; legs: Leg[]; durationMin: number; stops: number; layovers: number[] }
export interface Offer {
  key: number; raw: SearchShoppingResult; directions: Direction[]; tickets: SearchTicket[];
  total: number; currency: string; carriers: string[]; durationMin: number; stops: number; depTs: number;
}

const arr = <T,>(v: T[] | undefined | null): T[] => (Array.isArray(v) ? v : []);
const num = (v: unknown): number => (typeof v === 'number' && isFinite(v) ? v : 0);

/** YYYYMMDDHHMM -> epoch ms (treated as UTC so differences between local times are comparable) */
export const parseTime = (s?: string): number => {
  if (!s || !/^\d{12}/.test(s)) return NaN;
  return Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8), +s.slice(8, 10), +s.slice(10, 12));
};
export const fmtClock = (s?: string) => (s && s.length >= 12 ? `${s.slice(8, 10)}:${s.slice(10, 12)}` : '--:--');
export const fmtDate = (s?: string) => (s && s.length >= 8 ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}` : '');
export const fmtDur = (m: number) => (m > 0 ? `${Math.floor(m / 60)}h ${String(Math.round(m % 60)).padStart(2, '0')}m` : '-');
const symbols = new Map<string, string>();
/** Currency symbol from an ISO code via Intl (no deps); falls back to the code itself. */
export const currencySymbol = (cur: string): string => {
  let s = symbols.get(cur);
  if (s === undefined) {
    try { s = new Intl.NumberFormat('en', { style: 'currency', currency: cur, currencyDisplay: 'narrowSymbol' }).formatToParts(0).find((p) => p.type === 'currency')?.value ?? cur; } catch { s = cur; }
    symbols.set(cur, s);
  }
  return s;
};
export const money = (n: number, cur: string) => {
  const sym = currencySymbol(cur);
  const amt = n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return sym !== cur ? `${sym} ${amt}` : `${amt} ${cur}`;
};

export const counts = (rq?: Partial<SearchRequest> | null): Record<number, number> => ({
  0: num(rq?.adultNumber) || 0, 1: num(rq?.childNumber) || 0, 2: num(rq?.infantNumber) || 0,
});

export function ticketTotal(t: SearchTicket, c: Record<number, number>): number {
  return arr(t.priceList).reduce((sum, p) => sum + (num(p.fare) + num(p.tax)) * (c[p.passengerType] ?? 0), 0);
}

export function buildOffers(rs: SearchResponse | null | undefined, rq?: Partial<SearchRequest> | null): Offer[] {
  const flights = new Map<number, SearchFlight>();
  arr(rs?.flightList).forEach((f) => flights.set(f?.flightRefNum, f));
  const c = counts(rq);
  const party = c[0] + c[1] + c[2] > 0 ? c : { 0: 1, 1: 0, 2: 0 };
  return arr(rs?.shoppingResultList).map((raw, key) => {
    const groups = new Map<number, Leg[]>();
    arr(raw?.flightRefList).forEach((ref) => {
      const l = groups.get(ref.travelDirection) ?? [];
      l.push({ ref, flight: flights.get(ref.flightRefNum) });
      groups.set(ref.travelDirection, l);
    });
    const directions: Direction[] = [...groups.entries()].sort((a, b) => a[0] - b[0]).map(([dir, legs]) => {
      legs.sort((a, b) => num(a.ref.flightSeq) - num(b.ref.flightSeq));
      const layovers = legs.slice(1).map((l, i) => {
        const d = (parseTime(l.flight?.depTime) - parseTime(legs[i].flight?.arrTime)) / 60000;
        return isFinite(d) ? d : 0;
      });
      const flown = legs.reduce((s, l) => s + num(l.flight?.duration), 0);
      return { dir, legs, layovers, durationMin: flown + layovers.reduce((s, v) => s + v, 0),
        stops: legs.length - 1 + legs.reduce((s, l) => s + arr(l.flight?.stops).length, 0) };
    });
    const tickets = arr(raw?.ticketList);
    const carriers = [...new Set(directions.flatMap((d) => d.legs.map((l) => l.flight?.marketingCarrier ?? '')).filter(Boolean))];
    const dep = parseTime(directions[0]?.legs[0]?.flight?.depTime);
    return { key, raw, directions, tickets, carriers, currency: tickets[0]?.currency ?? '',
      total: tickets.reduce((s, t) => s + ticketTotal(t, party), 0),
      durationMin: directions.reduce((s, d) => s + d.durationMin, 0),
      stops: directions.reduce((m, d) => Math.max(m, d.stops), 0), depTs: isFinite(dep) ? dep : Infinity };
  });
}
