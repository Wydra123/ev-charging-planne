import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

import { env } from '../lib/env';
import { MIX } from './energy-mix';

/** Absolute URL of an API endpoint, as the app requests it. */
export function apiUrl(path: `/${string}`): string {
  return new URL(path, env.VITE_API_URL).toString();
}

/**
 * MSW server for tests. Each test registers its own handlers with `server.use(...)`; the ones below
 * stay after every reset. The header asks who is signed in on every page, and a visitor without
 * a session is the usual case (`signedInAs` in accounts.ts changes it). The home page is the mix,
 * where many tests start or end up, so it gets the design's forecast.
 */
export const server = setupServer(
  http.get(apiUrl('/api/me'), () =>
    HttpResponse.json(
      { error: { code: 'UNAUTHENTICATED', message: 'Sign in to continue.' } },
      { status: 401 },
    ),
  ),
  http.get(apiUrl('/api/energy/mix'), () => HttpResponse.json(MIX)),
);
