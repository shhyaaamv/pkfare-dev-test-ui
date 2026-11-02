import { hasActuatorUrl, http, setServerUp, type HttpExchange } from './httpClient';

export const actuatorHealth = (signal?: AbortSignal): Promise<HttpExchange<{ status: string }>> =>
  http('/actuator/health', { target: 'actuator', signal });

export type HealthState = 'up' | 'down' | 'unknown';
export async function checkHealth(signal?: AbortSignal): Promise<{ state: HealthState; actuator: HttpExchange<{ status: string }> | null }> {
  if (!hasActuatorUrl()) return { state: 'unknown', actuator: null };
  const a = await actuatorHealth(signal);
  const state: HealthState = a.response?.body?.status === 'UP' ? 'up' : 'down';
  setServerUp(state === 'up');
  return { state, actuator: a };
}
