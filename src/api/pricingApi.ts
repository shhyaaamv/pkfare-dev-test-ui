import { http, type HttpExchange } from './httpClient';
import type { QteRequest, QteResponse } from '../types/pricing';

export type PricingExchange = HttpExchange<QteResponse>;

/** connector-pkfare QTE route (OfferController: POST /qte). */
export const PRICING_PATH = '/qte';

/** POST QTE. Pass a string to send a raw (possibly malformed) body. */
export const price = (body: QteRequest | Partial<QteRequest> | string, signal?: AbortSignal): Promise<PricingExchange> =>
  http<QteResponse>(PRICING_PATH, typeof body === 'string' ? { method: 'POST', rawBody: body, signal } : { method: 'POST', body, signal });
