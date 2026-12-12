import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

import { env } from '../lib/env';

/** Absolute URL of an API endpoint, as the app requests it. */
export function apiUrl(path: `/${string}`): string {
  return new URL(path, env.VITE_API_URL).toString();
}

/**
 * MSW server for tests. Each test registers its own handlers with `server.use(...)`; the one below
 * stays after every reset: the header asks who is signed in on every page, and a visitor without
 * a session is the usual case (`signedInAs` in accounts.ts changes it).
 */
export const server = setupServer(
  http.get(apiUrl('/api/me'), () =>
    HttpResponse.json(
      { error: { code: 'UNAUTHENTICATED', message: 'Sign in to continue.' } },
      { status: 401 },
    ),
  ),
);
