import { http, type HttpExchange } from './httpClient';

export const ping = (signal?: AbortSignal): Promise<HttpExchange> => http('/ping', { signal });
export const actuatorHealth = (signal?: AbortSignal): Promise<HttpExchange<{ status: string }>> =>
  http('/actuator/health', { target: 'actuator', signal });

export type HealthState = 'up' | 'down' | 'unknown';
export async function checkHealth(signal?: AbortSignal): Promise<{ state: HealthState; ping: HttpExchange; actuator: HttpExchange<{ status: string }> }> {
  const [p, a] = await Promise.all([ping(signal), actuatorHealth(signal)]);
  const pingOk = p.response?.status === 200;
  const actOk = a.response?.body?.status === 'UP';
  return { state: pingOk && actOk ? 'up' : !p.response && !a.response ? 'down' : pingOk || actOk ? 'unknown' : 'down', ping: p, actuator: a };
}
