import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

import { bestWindow } from './best-window';
import { CHARGERS } from './chargers';
import { MIX } from './energy-mix';
import { ENERGY_SLOTS } from './energy-slots';

export function apiUrl(path: `/${string}`): string {
  return new URL(path, window.location.origin).toString();
}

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
  http.get(apiUrl('/api/chargers/:id/bookings'), () => HttpResponse.json([])),
  http.get(apiUrl('/api/chargers/:id/best-window'), ({ request }) =>
    HttpResponse.json(bestWindow(Number(new URL(request.url).searchParams.get('hours')))),
  ),
  http.get(apiUrl('/api/reservations'), () => HttpResponse.json([])),
);
