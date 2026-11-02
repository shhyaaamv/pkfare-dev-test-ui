import { http, type HttpExchange } from './httpClient';

export interface Airline { airlineCode: string; airlineName: string; iataThreeDigitCode?: string; icaoCode?: string; country?: string }
export interface AirlinesResponse { code: string; status: string; response?: Airline[] }

/** POST entrygate OpenData/airlines (no body). Routing is by headers, per the Entrygate contract. */
export const airlines = (signal?: AbortSignal): Promise<HttpExchange<AirlinesResponse>> =>
  http<AirlinesResponse>('/rest/request', { method: 'POST', target: 'entrygate', signal, headers: { 'Content-Type': 'application/json', Service: 'OpenData', Resource: 'airlines', Method: 'POST' } });
