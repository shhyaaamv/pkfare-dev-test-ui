import { useSyncExternalStore } from 'react';
import type { SearchRequest } from '../../types/search';
import type { Offer } from '../search/results/model';

/** Status/time metrics of the search exchange the offer came from, shown on the pricing page. */
export interface SearchMeta { status?: number; msg?: string; httpStatus?: number; durationMs?: number; offers: number; flights: number }

/** The offer picked on the search results page, handed to the pricing page (in memory, like pendingSearch). */
export interface SelectedOffer { offer: Offer; request: Partial<SearchRequest> | null; search: SearchMeta; cheapest: boolean }

let current: SelectedOffer | null = null;
const subs = new Set<() => void>();
export const setSelectedOffer = (v: SelectedOffer | null) => { current = v; subs.forEach((f) => f()); };
export const useSelectedOffer = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => current);
