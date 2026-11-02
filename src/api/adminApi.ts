import { http, type HttpExchange } from './httpClient';

/**
 * connector-pkfare operational endpoints (besides POST /search and POST /qte).
 * API :9084  -> GET /ping (text/plain), POST /reload (ClusterReloadResult)
 * Actuator :7111 -> /actuator/health (healthApi.ts), /actuator/metrics (JSON), /actuator/prometheus (text)
 */

/** ClusterReloadResult: shape is not in a published schema yet, so it is kept open and rendered as JSON. */
export type ClusterReloadResult = Record<string, unknown>;

/** Spring Boot /actuator/metrics: list of meter names. */
export interface ActuatorMetricNames { names: string[] }
/** Spring Boot /actuator/metrics/{name}: one meter. */
export interface ActuatorMetric {
  name: string;
  description?: string | null;
  baseUnit?: string | null;
  measurements: { statistic: string; value: number }[];
  availableTags: { tag: string; values: string[] }[];
}

/** GET /ping on the API port. Not pre-checked against actuator, so it tells you whether :9084 itself answers. */
export const ping = (signal?: AbortSignal): Promise<HttpExchange<null>> =>
  http<null>('/ping', { responseType: 'text', skipHealthCheck: true, signal });

/** POST /reload: reloads adapter configuration across the cluster. */
export const reload = (signal?: AbortSignal): Promise<HttpExchange<ClusterReloadResult>> =>
  http<ClusterReloadResult>('/reload', { method: 'POST', signal });

/** GET /actuator/metrics, or /actuator/metrics/{name} when a meter name is given. */
export function actuatorMetrics(signal?: AbortSignal): Promise<HttpExchange<ActuatorMetricNames>>;
export function actuatorMetrics(name: string, signal?: AbortSignal): Promise<HttpExchange<ActuatorMetric>>;
export function actuatorMetrics(a?: string | AbortSignal, b?: AbortSignal) {
  const name = typeof a === 'string' ? a : undefined;
  const signal = typeof a === 'string' ? b : a;
  return http(name ? `/actuator/metrics/${encodeURIComponent(name)}` : '/actuator/metrics', { target: 'actuator', signal });
}

/** GET /actuator/prometheus (text exposition format). */
export const actuatorPrometheus = (signal?: AbortSignal): Promise<HttpExchange<null>> =>
  http<null>('/actuator/prometheus', { target: 'actuator', responseType: 'text', signal });
