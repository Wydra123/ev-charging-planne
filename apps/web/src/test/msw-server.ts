import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

import { apiOrigin } from '../lib/env';
import { bestWindow } from './best-window';
import { CHARGERS } from './chargers';
import { MIX } from './energy-mix';
import { ENERGY_SLOTS } from './energy-slots';

/** Absolute URL of an API endpoint, as the app requests it. */
export function apiUrl(path: `/${string}`): string {
  return new URL(path, apiOrigin()).toString();
}

/**
 * MSW server for tests. Each test registers its own handlers with `server.use(...)`; the ones below
 * stay after every reset. The header asks who is signed in on every page, and a visitor without
 * a session is the usual case (`signedInAs` in accounts.ts changes it). The home page is the mix,
 * where many tests start or end up, so it gets the design's forecast; the charging window page,
 * where the header's tests run, gets the windows and the half-hours of the same forecast. Signing
 * in leads to a new reservation, whose form lists the chargers and the picked one's week (and its
 * cleanest free window); „Moje rezerwacje” starts empty.
 */
export const server = setupServer(
  http.get(apiUrl('/api/me'), () =>
    HttpResponse.json(
      { error: { code: 'UNAUTHENTICATED', message: 'Sign in to continue.' } },
      { status: 401 },
    ),
  ),
  http.get(apiUrl('/api/energy/mix'), () => HttpResponse.json(MIX)),
  http.get(apiUrl('/api/energy/best-window'), ({ request }) => {
    const response = bestWindow(Number(new URL(request.url).searchParams.get('hours')));
    return response
      ? HttpResponse.json(response)
      : HttpResponse.json(
          { error: { code: 'VALIDATION_ERROR', message: 'Hours must be 1–6.' } },
          { status: 400 },
        );
  }),
  http.get(apiUrl('/api/energy/slots'), () => HttpResponse.json(ENERGY_SLOTS)),
  http.get(apiUrl('/api/chargers'), () => HttpResponse.json(CHARGERS)),
  // A picked charger shows its week; free unless a test says otherwise, so its cleanest free
  // window is the cleanest window of the forecast.
  http.get(apiUrl('/api/chargers/:id/bookings'), () => HttpResponse.json([])),
  http.get(apiUrl('/api/chargers/:id/best-window'), ({ request }) =>
    HttpResponse.json(bestWindow(Number(new URL(request.url).searchParams.get('hours')))),
  ),
  http.get(apiUrl('/api/reservations'), () => HttpResponse.json([])),
);
