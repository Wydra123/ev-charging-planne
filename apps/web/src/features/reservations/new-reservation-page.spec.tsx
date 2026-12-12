import type { ErrorCode, Reservation } from '@ev/shared';
import { screen, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { signedInAs } from '@/test/accounts';
import { CHARGERS } from '@/test/chargers';
import { apiUrl, server } from '@/test/msw-server';
import { renderAppAt } from '@/test/render';
import { restoreDeviceZone, visitorIn } from '@/test/time-zone';

/** Wednesday 9 December 2026, 13:40 UK time: the design's moment. */
const NOW = new Date('2026-12-09T13:40:00Z');

function chargerByCode(code: string) {
  const charger = CHARGERS.find((option) => option.code === code);
  if (!charger) {
    throw new Error(`No charger ${code}`);
  }
  return charger;
}

const BRISTOL = chargerByCode('BRS-01');

function apiError(status: number, code: ErrorCode, details?: Record<string, unknown>): Response {
  return HttpResponse.json({ error: { code, message: 'Refused.', details } }, { status });
}

function reservationOf(body: { chargerId: string; start: string; hours: number }): Reservation {
  const charger = CHARGERS.find((option) => option.id === body.chargerId) ?? BRISTOL;
  return {
    id: '9d2e7c1a-4b3f-4a5e-8c6d-0e1f2a3b4c5d',
    charger: { id: charger.id, code: charger.code, name: charger.name, city: charger.city },
    start: body.start,
    end: new Date(Date.parse(body.start) + body.hours * 3_600_000).toISOString(),
    status: 'ACTIVE',
    createdAt: NOW.toISOString(),
    cancelledAt: null,
  };
}

/** Answers `POST /api/reservations` and keeps the bodies it got. */
function serveReservations(answer?: () => Response): unknown[] {
  const bodies: unknown[] = [];
  server.use(
    http.post(apiUrl('/api/reservations'), async ({ request }) => {
      const body = (await request.json()) as Parameters<typeof reservationOf>[0];
      bodies.push(body);
      return answer?.() ?? HttpResponse.json(reservationOf(body), { status: 201 });
    }),
  );
  return bodies;
}

async function renderForm(path = '/reservations/new') {
  signedInAs();
  const view = renderAppAt(path);
  await screen.findByRole('radio', { name: /Temple Meads/ });
  return view;
}

function startSelect(): HTMLSelectElement {
  return screen.getByRole('combobox', { name: 'Godzina rozpoczęcia (czas UK)' });
}

/** Bristol, Thursday 10 December, 3 h from 03:00 UK time, unless told otherwise. */
async function fillIn(
  user: UserEvent,
  { charger = /Temple Meads/, day = 'czwartek, 10 grudnia', hours = '3 h', start = '03:00' } = {},
) {
  await user.click(screen.getByRole('radio', { name: charger }));
  await user.click(screen.getByRole('button', { name: day }));
  await user.click(screen.getByRole('button', { name: hours }));
  await user.selectOptions(startSelect(), start);
}

describe('NewReservationPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    visitorIn('Europe/London');
  });

  afterEach(() => {
    vi.useRealTimers();
    restoreDeviceZone();
  });

  it('lists three chargers, all of them on request, and keeps the picked one in view', async () => {
    const { user } = await renderForm();

    expect(screen.getAllByRole('radio')).toHaveLength(3);
    expect(screen.getByText('Pokazujemy 3 z 5 ładowarek')).toBeVisible();
    expect(
      screen.getByRole('radio', { name: /Bristol · Temple Meads\s*BRS-01 · 22 kW/ }),
    ).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Pokaż wszystkie (5)' }));
    await user.click(screen.getByRole('radio', { name: /King’s Cross Rapid/ }));
    await user.click(screen.getByRole('button', { name: 'Zwiń listę' }));

    expect(screen.getAllByRole('radio')).toHaveLength(4);
    expect(screen.getByRole('radio', { name: /King’s Cross Rapid/ })).toBeChecked();
    expect(screen.getByText('Pokazujemy 3 i wybraną z 5 ładowarek')).toBeVisible();
  });

  it('offers the days from today to 30 days ahead, month by month', async () => {
    const { user } = await renderForm();

    expect(screen.getByText('grudzień 2026')).toBeVisible();
    expect(screen.getByRole('button', { name: 'wtorek, 8 grudnia' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'środa, 9 grudnia (dziś)' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Poprzedni miesiąc' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Następny miesiąc' }));

    expect(screen.getByText('styczeń 2027')).toBeVisible();
    expect(screen.getByRole('button', { name: 'piątek, 8 stycznia' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'sobota, 9 stycznia' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Następny miesiąc' })).toBeDisabled();
  });

  it('offers the half-hours of the picked day in UK time, with those already begun closed', async () => {
    const { user } = await renderForm();

    expect(startSelect()).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'środa, 9 grudnia (dziś)' }));

    const options = within(startSelect()).getAllByRole<HTMLOptionElement>('option');
    expect(options).toHaveLength(49);
    expect(options.find((option) => option.text === '13:30')).toBeDisabled();
    expect(options.find((option) => option.text === '14:00')).toBeEnabled();
  });

  it('books the picked term and confirms it with a toast', async () => {
    const bodies = serveReservations();
    const { user, router } = await renderForm();

    await fillIn(user);
    expect(
      screen.getByText('czw., 10.12 · 03:00–06:00 · 3 h · BRS-01 · Bristol, Temple Meads'),
    ).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Zarezerwuj' }));

    expect(await screen.findByText('Zarezerwowano')).toBeVisible();
    expect(screen.getByText('BRS-01 · czw., 10.12, 03:00–06:00 czasu UK')).toBeVisible();
    expect(bodies).toEqual([
      { chargerId: BRISTOL.id, start: '2026-12-10T03:00:00.000Z', hours: 3 },
    ]);
    // The same term cannot be booked twice: the start is to be picked again.
    expect(startSelect()).toHaveValue('');
    expect(screen.getByText('Wybierz jeszcze: godzinę')).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Moje rezerwacje' }));
    expect(router.state.location.pathname).toBe('/reservations');
  });

  it('explains a taken slot with the reservation in the way (409)', async () => {
    serveReservations(() =>
      apiError(409, 'SLOT_TAKEN', {
        conflict: { start: '2026-12-10T04:00:00Z', end: '2026-12-10T06:00:00Z' },
      }),
    );
    const { user } = await renderForm();

    await fillIn(user);
    await user.click(screen.getByRole('button', { name: 'Zarezerwuj' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Ten termin jest już zajęty');
    expect(alert).toHaveTextContent(
      'BRS-01 ma już rezerwację czw., 10.12, 04:00–06:00 czasu UK. Wybierz inną godzinę albo inną ładowarkę.',
    );

    await user.selectOptions(startSelect(), '06:00');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it.each<[ErrorCode, number, string]>([
    ['RESERVATION_IN_PAST', 422, 'Ten termin już minął'],
    ['RESERVATION_TOO_FAR', 422, 'Ten termin jest za daleko'],
    ['INVALID_DURATION', 422, 'Tego terminu nie da się zarezerwować'],
    ['NOT_FOUND', 404, 'Tej ładowarki już nie ma'],
    ['INTERNAL_ERROR', 500, 'Nie udało się zarezerwować'],
  ])('translates the refusal %s', async (code, status, title) => {
    serveReservations(() => apiError(status, code));
    const { user } = await renderForm();

    await fillIn(user);
    await user.click(screen.getByRole('button', { name: 'Zarezerwuj' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(title);
  });

  it('says what is missing instead of sending an incomplete form', async () => {
    const bodies = serveReservations();
    const { user } = await renderForm();

    expect(
      screen.getByText('Wybierz jeszcze: ładowarkę, dzień, czas trwania, godzinę'),
    ).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Zarezerwuj' }));

    expect(await screen.findByText('Wybierz ładowarkę.')).toBeVisible();
    expect(screen.getByText('Wybierz dzień.')).toBeVisible();
    expect(screen.getByText('Wybierz czas trwania.')).toBeVisible();
    expect(screen.getByText('Wybierz godzinę rozpoczęcia.')).toBeVisible();
    expect(screen.getByRole('radio', { name: /Temple Meads/ })).toHaveFocus();
    expect(bodies).toEqual([]);
  });

  it('keeps the picked time when another day is chosen', async () => {
    const { user } = await renderForm();

    await fillIn(user, { start: '17:30' });
    await user.click(screen.getByRole('button', { name: 'piątek, 11 grudnia' }));

    expect(startSelect()).toHaveDisplayValue('17:30');
    expect(screen.getByText(/^pt\., 11\.12 · 17:30–20:30/)).toBeVisible();
  });

  it('adds the time of a visitor whose clock differs from the UK', async () => {
    visitorIn('Europe/Warsaw');
    const { user } = await renderForm();

    await fillIn(user);

    expect(screen.getByText('Twój czas (CET): czw., 10.12, 04:00–07:00')).toBeVisible();
  });

  it('fills the term in from the address', async () => {
    await renderForm('/reservations/new?start=2026-12-10T03:00:00Z&hours=3');

    expect(screen.getByRole('button', { name: 'czwartek, 10 grudnia' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: '3 h' })).toHaveAttribute('aria-pressed', 'true');
    expect(startSelect()).toHaveDisplayValue('03:00');
    expect(screen.getByText('Wybierz jeszcze: ładowarkę')).toBeVisible();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('says when the start in the address can no longer be booked', async () => {
    const { user } = await renderForm('/reservations/new?start=2026-12-09T10:00:00Z&hours=3');

    expect(screen.getByRole('status')).toHaveTextContent(
      'Termin z linku jest już niedostępny: minął albo wypada ponad 30 dni naprzód.',
    );
    expect(screen.getByRole('button', { name: 'środa, 9 grudnia (dziś)' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(startSelect()).toHaveValue('');

    await user.selectOptions(startSelect(), '14:00');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('says when the chargers cannot be loaded and loads them again on request', async () => {
    server.use(
      http.get(apiUrl('/api/chargers'), () => apiError(500, 'INTERNAL_ERROR'), { once: true }),
    );
    signedInAs();
    const { user } = renderAppAt('/reservations/new');

    expect(await screen.findByText('Nie udało się wczytać ładowarek.')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Spróbuj ponownie' }));

    expect(await screen.findByRole('radio', { name: /Temple Meads/ })).toBeVisible();
  });
});
