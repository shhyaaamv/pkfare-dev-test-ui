import { http, type HttpExchange } from './httpClient';
import type { SearchRequest, SearchResponse } from '../types/search';

export type SearchExchange = HttpExchange<SearchResponse>;

/** POST /search. Pass a string to send a raw (possibly malformed) body. */
export const search = (body: SearchRequest | Partial<SearchRequest> | string, signal?: AbortSignal): Promise<SearchExchange> =>
  http<SearchResponse>('/search', typeof body === 'string' ? { method: 'POST', rawBody: body, signal } : { method: 'POST', body, signal });
