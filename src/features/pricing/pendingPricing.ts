import { useSyncExternalStore } from 'react';

/** In-flight pricing request shared between the pricing page and the pricing results page. */
export interface PendingPricing { request: unknown }

let current: PendingPricing | null = null;
const subs = new Set<() => void>();
export const setPendingPricing = (p: PendingPricing | null) => { current = p; subs.forEach((f) => f()); };
export const usePendingPricing = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => current);
