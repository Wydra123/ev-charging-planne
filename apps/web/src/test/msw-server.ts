import { setupServer } from 'msw/node';

import { env } from '../lib/env';

/** MSW server for tests. Each test registers its own handlers with `server.use(...)`. */
export const server = setupServer();

/** Absolute URL of an API endpoint, as the app requests it. */
export function apiUrl(path: `/${string}`): string {
  return new URL(path, env.VITE_API_URL).toString();
}
