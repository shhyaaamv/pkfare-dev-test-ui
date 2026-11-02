import { http, type HttpExchange } from './httpClient';
import type { OrderRequest, OrderResponse } from '../types/order';

export type OrderExchange = HttpExchange<OrderResponse>;

/** adapter-v1v3-pkfare Order route (OrderController: POST /order). */
export const ORDER_PATH = '/order';

/** POST Order. Pass a string to send a raw (possibly malformed) body. */
export const placeOrder = (body: OrderRequest | Partial<OrderRequest> | string, signal?: AbortSignal): Promise<OrderExchange> =>
  http<OrderResponse>(ORDER_PATH, typeof body === 'string' ? { method: 'POST', rawBody: body, signal } : { method: 'POST', body, signal });
