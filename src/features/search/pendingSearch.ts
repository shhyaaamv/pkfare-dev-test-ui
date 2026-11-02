import { useSyncExternalStore } from 'react';
import type { SearchRequest } from '../../types/search';

/** In-flight search shared between the search form and the results page. */
export interface PendingSearch { request: Partial<SearchRequest> }

let current: PendingSearch | null = null;
const subs = new Set<() => void>();
export const setPendingSearch = (p: PendingSearch | null) => { current = p; subs.forEach((f) => f()); };
export const usePendingSearch = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => current);
