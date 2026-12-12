import type { CheckInRequest, ErrorCode, Reservation } from '@ev/shared';
import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { signedInAs } from '@/test/accounts';
import { CHARGERS } from '@/test/chargers';
import { apiUrl, server } from '@/test/msw-server';
import { renderAppAt } from '@/test/render';
import { restoreDeviceZone, visitorIn } from '@/test/time-zone';

/** Wednesday 9 December 2026, 18:52 UK time: the design's moment, 23 minutes before 19:15. */
const NOW = new Date('2026-12-09T18:52:00Z');

const LONDON = CHARGERS.find((charger) => charger.code === 'LDN-01');
if (!LONDON) {
  throw new Error('No charger LDN-01');
}

const ID = '9d2e7c1a-4b3f-4a5e-8c6d-0e1f2a3b4c5d';

/** London tonight 19:00–21:00 UK time, as in the design. */
const TONIGHT: Reservation = {
  id: ID,
  charger: { id: LONDON.id, code: LONDON.code, name: LONDON.name, city: LONDON.city },
  start: '2026-12-09T19:00:00Z',
  end: '2026-12-09T21:00:00Z',
  status: 'ACTIVE',
  createdAt: '2026-12-01T10:00:00Z',
  cancelledAt: null,
  remindAt: null,
  reminderSentAt: null,
  checkedInAt: null,
};

/** 0.00036° of latitude north of the charger: 40 m away. */
const NEARBY = { latitude: LONDON.lat + 0.00036, longitude: LONDON.lng };

function apiError(status: number, code: ErrorCode, details?: Record<string, unknown>): Response {
  return HttpResponse.json({ error: { code, message: 'Refused.', details } }, { status });
}

/**
 * Answers `POST /api/reservations/:id/check-in` with `answer(body)`, or with the reservation
 * confirmed now; keeps the bodies.
 */
function serveCheckIn(answer?: (body: CheckInRequest) => Response | undefined): CheckInRequest[] {
  const bodies: CheckInRequest[] = [];
  server.use(
    http.post(apiUrl('/api/reservations/:id/check-in'), async ({ request }) => {
      const body = (await request.json()) as CheckInRequest;
      bodies.push(body);
      return answer?.(body) ?? HttpResponse.json({ ...TONIGHT, checkedInAt: NOW.toISOString() });
    }),
  );
  return bodies;
}

/** The browser answers each request for the location with `answer`, a moment later. */
function locationAnswers(answer: { latitude: number; longitude: number } | { code: number }) {
  const options: (PositionOptions | undefined)[] = [];
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: {
      getCurrentPosition: (
        success: (position: { coords: { latitude: number; longitude: number } }) => void,
        failure: (error: { code: number }) => void,
        given?: PositionOptions,
      ) => {
        options.push(given);
        setTimeout(() => ('code' in answer ? failure(answer) : success({ coords: answer })));
      },
    },
  });
  return options;
}

async function renderCheckIn(reservation: Reservation = TONIGHT) {
  signedInAs();
  server.use(http.get(apiUrl('/api/reservations'), () => HttpResponse.json([reservation])));
  const view = renderAppAt(`/reservations/${reservation.id}/check-in`);
  await screen.findByRole('heading', { level: 1, name: 'Potwierdź przybycie' });
  return view;
}

const panel = () => screen.getByRole('region', { name: 'Potwierdzenie' });
const card = () => screen.getByRole('region', { name: 'Twoja rezerwacja' });

describe('CheckInPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    visitorIn('Europe/London');
  });

  afterEach(() => {
    vi.useRealTimers();
    restoreDeviceZone();
    Reflect.deleteProperty(navigator, 'geolocation');
  });

  it('shows the reservation, the window counting down and why it matters', async () => {
    await renderCheckIn();

    expect(screen.getByText('Dziś · 18:52 czasu UK')).toBeVisible();
    expect(within(card()).getByText('19:00–21:00')).toBeVisible();
    expect(within(card()).getByRole('status')).toHaveTextContent('Czeka na potwierdzenie');
    expect(await within(card()).findByText('(LDN-01, 150 kW)')).toBeVisible();
    expect(within(card()).getByText('środa, 9 grudnia')).toBeVisible();
    // Crockford Base32 of the id's first 20 bits, 0x9d2e7 (D-191).
    expect(within(card()).getByText('R-KMQ7')).toBeVisible();
    expect(within(card()).getByText('Check-in od 18:45')).toBeVisible();
    expect(within(card()).getByText('do 19:15')).toBeVisible();
    expect(within(card()).getByText('Na potwierdzenie zostało 23 min.')).toBeVisible();
    expect(screen.getByText(/Bez potwierdzenia do/)).toHaveTextContent(
      'Bez potwierdzenia do 19:15 rezerwacja zostanie oznaczona jako nieobecność',
    );
    expect(screen.getByText(/blokują nowe rezerwacje/)).toHaveTextContent(
      '3 nieobecności w 30 dni blokują nowe rezerwacje na 7 dni.',
    );
  });

  it('confirms arrival with a precise location and leads on to plugging in', async () => {
    const options = locationAnswers(NEARBY);
    const bodies = serveCheckIn();
    const { user } = await renderCheckIn();
    // The distance comes from the list of chargers.
    await within(card()).findByText('(LDN-01, 150 kW)');

    await user.click(screen.getByRole('button', { name: 'Jestem na miejscu' }));

    expect(await screen.findByRole('heading', { name: 'Przybycie potwierdzone' })).toHaveFocus();
    expect(bodies).toEqual([{ location: { lat: NEARBY.latitude, lng: NEARBY.longitude } }]);
    expect(options[0]).toMatchObject({ enableHighAccuracy: true, maximumAge: 0 });
    expect(
      screen.getByText(
        '18:52 · lokalizacja (40 m od ładowarki). Możesz podłączyć auto — ładowarka czeka na Ciebie do 21:00.',
      ),
    ).toBeVisible();
    expect(within(card()).getByRole('status')).toHaveTextContent('Przybycie potwierdzone');
    expect(
      within(card()).getByText('Potwierdzone o 18:52 — nic więcej nie musisz robić.'),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: 'Podłączam auto' })).toHaveAttribute(
      'href',
      `/reservations/${ID}/confirmed`,
    );
  });

  it('says how far away the driver is and offers the charger’s code instead', async () => {
    locationAnswers({ latitude: 51.5154, longitude: -0.1245 });
    serveCheckIn(() =>
      apiError(422, 'TOO_FAR_FROM_CHARGER', { distanceM: 2224, maxDistanceM: 150 }),
    );
    const { user } = await renderCheckIn();

    await user.click(screen.getByRole('button', { name: 'Jestem na miejscu' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Jesteś 2,2 km od ładowarki');
    await user.click(screen.getByRole('button', { name: 'Wpisz kod z ładowarki' }));
    expect(screen.getByRole('textbox', { name: 'Kod z ładowarki' })).toBeVisible();
  });

  it('confirms arrival with the charger’s code after a wrong one', async () => {
    const bodies = serveCheckIn(({ code }) =>
      code === '4821' ? undefined : apiError(422, 'INVALID_CHARGER_CODE', { attemptsLeft: 4 }),
    );
    const { user } = await renderCheckIn();

    await user.click(screen.getByRole('button', { name: 'Wpisz kod z ekranu ładowarki' }));
    const field = screen.getByRole('textbox', { name: 'Kod z ładowarki' });
    expect(within(panel()).getByText('LDN-01')).toBeVisible();
    // The demo has no real chargers: their screens open in the app (D-199).
    expect(screen.getByRole('link', { name: 'ekran ładowarki LDN-01' })).toHaveAttribute(
      'href',
      `/chargers/${LONDON.id}/screen`,
    );
    // Only digits get in, at most four of them.
    await user.type(field, '12a345');
    expect(field).toHaveValue('1234');
    await user.click(screen.getByRole('button', { name: 'Potwierdź' }));

    expect(
      await screen.findByText(
        'Kod się nie zgadza — sprawdź ekran ładowarki (kod mógł się właśnie zmienić). Pozostałe próby: 4.',
      ),
    ).toBeVisible();
    expect(field).toHaveValue('');
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(field).toHaveFocus();

    await user.type(field, '4821{Enter}');

    expect(await screen.findByRole('heading', { name: 'Przybycie potwierdzone' })).toBeVisible();
    expect(
      screen.getByText(
        '18:52 · kod z ładowarki. Możesz podłączyć auto — ładowarka czeka na Ciebie do 21:00.',
      ),
    ).toBeVisible();
    expect(bodies).toEqual([{ code: '1234' }, { code: '4821' }]);
  });

  it('sends no code shorter than four digits', async () => {
    const bodies = serveCheckIn();
    const { user } = await renderCheckIn();

    await user.click(screen.getByRole('button', { name: 'Wpisz kod z ekranu ładowarki' }));
    await user.type(screen.getByRole('textbox', { name: 'Kod z ładowarki' }), '482');
    const submit = screen.getByRole('button', { name: 'Potwierdź' });
    expect(submit).toHaveAttribute('aria-disabled', 'true');
    await user.click(submit);

    expect(bodies).toEqual([]);
  });

  it('takes no more codes after too many wrong ones and points to the location', async () => {
    serveCheckIn(() => apiError(429, 'TOO_MANY_ATTEMPTS'));
    const { user } = await renderCheckIn();

    await user.click(screen.getByRole('button', { name: 'Wpisz kod z ekranu ładowarki' }));
    await user.type(screen.getByRole('textbox', { name: 'Kod z ładowarki' }), '1234{Enter}');

    expect(
      await screen.findByText(
        'Za dużo błędnych kodów dla tej rezerwacji. Potwierdź przybycie lokalizacją.',
      ),
    ).toBeVisible();
    expect(screen.getByRole('textbox', { name: 'Kod z ładowarki' })).toBeDisabled();
  });

  it('explains a refused location and keeps the code at hand', async () => {
    locationAnswers({ code: 1 });
    const bodies = serveCheckIn();
    const { user } = await renderCheckIn();

    await user.click(screen.getByRole('button', { name: 'Jestem na miejscu' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Bez dostępu do lokalizacji nie sprawdzimy, czy jesteś przy ładowarce.',
    );
    expect(screen.getByRole('button', { name: 'Wpisz kod z ekranu ładowarki' })).toBeVisible();
    expect(bodies).toEqual([]);
  });

  it('waits for the window to open', async () => {
    vi.setSystemTime(new Date('2026-12-09T13:40:00Z'));
    await renderCheckIn();

    expect(within(panel()).getByRole('heading', { name: 'Potwierdzisz od 18:45' })).toBeVisible();
    expect(within(card()).getByText('Potwierdzenie otworzy się o 18:45.')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Jestem na miejscu' })).not.toBeInTheDocument();
  });

  it('shows an arrival confirmed earlier', async () => {
    await renderCheckIn({ ...TONIGHT, checkedInAt: '2026-12-09T18:50:00.000Z' });

    expect(
      screen.getByText(
        'Potwierdzone o 18:50. Możesz podłączyć auto — ładowarka czeka na Ciebie do 21:00.',
      ),
    ).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Przybycie potwierdzone' })).not.toHaveFocus();
  });

  it('tells a reservation marked as a no-show', async () => {
    vi.setSystemTime(new Date('2026-12-09T19:30:00Z'));
    await renderCheckIn({ ...TONIGHT, status: 'NO_SHOW' });

    expect(within(panel()).getByRole('heading', { name: 'Nieobecność' })).toBeVisible();
    expect(within(card()).getByRole('status')).toHaveTextContent('Nieobecność');
    expect(within(card()).getByText('Czas na potwierdzenie minął o 19:15.')).toBeVisible();
  });
});
