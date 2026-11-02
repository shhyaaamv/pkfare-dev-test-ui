import { useSyncExternalStore } from 'react';
import type { QteRequest, QteResponse } from '../../types/pricing';

/** Status/time metrics of the QTE exchange, shown at the top of the order page. */
export interface QteMeta { status?: number; msg?: string; httpStatus?: number; durationMs?: number }

/** The priced offer (QTE request + successful response) handed from the pricing results page to the order page. In memory only. */
export interface PricedForOrder { request: Partial<QteRequest> | null; response: QteResponse; meta: QteMeta; label: string }

let current: PricedForOrder | null = null;
const subs = new Set<() => void>();
export const setPricedForOrder = (v: PricedForOrder | null) => { current = v; subs.forEach((f) => f()); };
export const usePricedForOrder = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => current);

/** In-flight Order request shared between the order page and the order results page. */
export interface PendingOrder { request: unknown }
let pending: PendingOrder | null = null;
const pendingSubs = new Set<() => void>();
export const setPendingOrder = (p: PendingOrder | null) => { pending = p; pendingSubs.forEach((f) => f()); };
export const usePendingOrder = () => useSyncExternalStore((f) => { pendingSubs.add(f); return () => { pendingSubs.delete(f); }; }, () => pending);
