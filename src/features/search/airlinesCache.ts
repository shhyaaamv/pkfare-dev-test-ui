import { useSyncExternalStore } from 'react';
import { airlines, type Airline } from '../../api/openDataApi';
import type { SearchResponse } from '../../types/search';

const KEY = 'pkfare.airlines';
export type AirlineMap = Record<string, Airline>;

/** Carrier codes used anywhere in a search response. */
export const carrierCodes = (rs: SearchResponse | null | undefined): Set<string> => {
  const out = new Set<string>();
  for (const f of rs?.flightList ?? []) { if (f.marketingCarrier) out.add(f.marketingCarrier); if (f.operatingCarrier) out.add(f.operatingCarrier); }
  for (const r of rs?.shoppingResultList ?? []) for (const t of r.ticketList ?? []) if (t.validatingCarrier) out.add(t.validatingCarrier);
  return out;
};

export const filterAirlines = (list: Airline[], codes: Set<string>): AirlineMap =>
  Object.fromEntries(list.filter((a) => codes.has(a.airlineCode)).map((a) => [a.airlineCode, a]));

const read = (): AirlineMap => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') as AirlineMap; } catch { return {}; } };
let snap: AirlineMap = read();
const subs = new Set<() => void>();
export const getAirlines = (): AirlineMap => snap;
/** Reactive airline map: components re-render when a search stores a fresh list. */
export const useAirlines = (): AirlineMap => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, getAirlines);
/** "EK Emirates" when known, else the bare code. */
export const airlineLabel = (code: string, map: AirlineMap): string => (map[code] ? `${code} ${map[code].airlineName}` : code);
export const getAirline = (code: string): Airline | undefined => getAirlines()[code];
export const airlineName = (code: string): string => getAirline(code)?.airlineName ?? code;

/** Call once per search: fetch the OpenData airline list, keep only airlines in the response, store for the whole booking flow. Never throws. */
export async function cacheAirlinesFor(rs: SearchResponse | null | undefined): Promise<void> {
  const codes = carrierCodes(rs);
  if (!codes.size) return;
  const ex = await airlines();
  const list = ex.response?.body?.response;
  if (!Array.isArray(list)) return;
  snap = filterAirlines(list, codes);
  try { localStorage.setItem(KEY, JSON.stringify(snap)); } catch { /* storage unavailable */ }
  subs.forEach((f) => f());
}
