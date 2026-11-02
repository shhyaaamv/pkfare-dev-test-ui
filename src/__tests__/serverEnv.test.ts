import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_ENV_URLS, detectServerEnv } from '../api/serverEnv';

const stubUp = (up: string[]) => {
  const calls: string[] = [];
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    calls.push(url);
    return { json: async () => ({ status: up.some(u => url.startsWith(u)) ? 'UP' : 'DOWN' }) };
  }));
  return calls;
};

describe('detectServerEnv', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('never probes QA (no actuator) and picks Local when its actuator is up', async () => {
    const calls = stubUp(['/actuator-api']);
    expect(await detectServerEnv(DEFAULT_ENV_URLS)).toBe('local');
    expect(calls).toEqual(['/actuator-api/actuator/health']);
  });
  it('picks QA first once it has a URL and is up', async () => {
    stubUp(['http://qa', '/actuator-api']);
    expect(await detectServerEnv({ ...DEFAULT_ENV_URLS, qa: { api: 'http://qa/api', actuator: 'http://qa/act' } })).toBe('qa');
  });
  it('falls through to Local and returns null when nothing is up', async () => {
    stubUp(['/local-act']);
    expect(await detectServerEnv({ ...DEFAULT_ENV_URLS, local: { api: '/local', actuator: '/local-act' } })).toBe('local');
    stubUp([]);
    expect(await detectServerEnv(DEFAULT_ENV_URLS)).toBeNull();
  });
});
