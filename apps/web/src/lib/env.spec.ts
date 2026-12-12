import { afterEach, describe, expect, it, vi } from 'vitest';

/** `env.ts` reads the variables once, when it is first imported. */
async function freshEnv() {
  vi.resetModules();
  return import('./env');
}

describe('apiOrigin', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('sends requests to the page’s own origin, so the session cookie is of the same site', async () => {
    vi.stubEnv('VITE_API_ORIGIN', '');
    const { apiOrigin } = await freshEnv();

    expect(apiOrigin()).toBe(window.location.origin);
  });

  it('sends them to the API origin when a build sets one', async () => {
    vi.stubEnv('VITE_API_ORIGIN', 'https://api.ev.example.com');
    const { apiOrigin } = await freshEnv();

    expect(apiOrigin()).toBe('https://api.ev.example.com');
  });

  it('fails at once on an address that is not one', async () => {
    vi.stubEnv('VITE_API_ORIGIN', 'ev-api');

    await expect(freshEnv()).rejects.toThrow('VITE_API_ORIGIN must be the API origin');
  });
});
