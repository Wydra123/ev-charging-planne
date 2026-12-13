import type { BestWindowResponse, Booking, ErrorCode, Reservation } from '@ev/shared';
import { act, screen, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { signedInAs } from '@/test/accounts';
import { bestWindow } from '@/test/best-window';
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
    remindAt: null,
    reminderSentAt: null,
    checkedInAt: null,
  };
}

/**
 * Answers `POST /api/reservations` and keeps the bodies it got; `GET` lists what was made, for the
 * confirmation the form leads to.
 */
function serveReservations(answer?: () => Response): unknown[] {
  const bodies: unknown[] = [];
  const made: Reservation[] = [];
  server.use(
    http.post(apiUrl('/api/reservations'), async ({ request }) => {
      const body = (await request.json()) as Parameters<typeof reservationOf>[0];
      bodies.push(body);
      const refusal = answer?.();
      if (refusal) {
        return refusal;
      }
      const reservation = reservationOf(body);
      made.push(reservation);
      return HttpResponse.json(reservation, { status: 201 });
    }),
    http.get(apiUrl('/api/reservations'), () => HttpResponse.json(made)),
  );
  return bodies;
}

const submitButton = () => screen.getByRole('button', { name: /^Zarezerwuj/ });

/** What the confirmation after booking says first. */
const confirmation = () => screen.findByRole('heading', { name: 'Ładowarka czeka na Ciebie' });

/** Answers `GET /api/chargers/:id/bookings` with what `bookings()` gives now; keeps the URLs. */
function serveBookings(bookings: () => Booking[]): URL[] {
  const requests: URL[] = [];
  server.use(
    http.get(apiUrl('/api/chargers/:id/bookings'), ({ request }) => {
      requests.push(new URL(request.url));
      return HttpResponse.json(bookings());
    }),
  );
  return requests;
}

/** The block of the calendar that shows `time`, e.g. „15:00–17:00”. */
function block(time: string): HTMLElement {
  const label = screen.getByText(time);
  if (!label.parentElement) {
    throw new Error(`No block for ${time}`);
  }
  return label.parentElement;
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

  it('picks the charger of a pin on the map, as its card would', async () => {
    const { user } = await renderForm();

    await user.click(screen.getByRole('button', { name: 'London · King’s Cross Rapid (LDN-01)' }));

    expect(screen.getByRole('radio', { name: /King’s Cross Rapid/ })).toBeChecked();
    expect(
      screen.getByRole('button', { name: 'London · King’s Cross Rapid (LDN-01)' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Pokazujemy 3 i wybraną z 5 ładowarek')).toBeVisible();
  });

  it('offers the days from today to 30 days ahead, month by month', async () => {
    const { user } = await renderForm();

    expect(screen.getByText('grudzień 2026')).toBeVisible();
    expect(screen.getByRole('button', { name: 'wtorek, 8 grudnia' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'środa, 9 grudnia (dziś)' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Poprzedni miesiąc' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );

    await user.click(screen.getByRole('button', { name: 'Następny miesiąc' }));

    expect(screen.getByText('styczeń 2027')).toBeVisible();
    expect(screen.getByRole('button', { name: 'piątek, 8 stycznia' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'sobota, 9 stycznia' })).toBeDisabled();
    // The arrow keeps the focus that pressed it, though there is no month further.
    expect(screen.getByRole('button', { name: 'Następny miesiąc' })).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Następny miesiąc' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await user.click(screen.getByRole('button', { name: 'Następny miesiąc' }));
    expect(screen.getByText('styczeń 2027')).toBeVisible();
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

  it('books the picked term and opens its confirmation (D-196)', async () => {
    const bodies = serveReservations();
    const { user, router } = await renderForm();

    expect(screen.getByText('Auto czeka — uzupełnij termin')).toBeVisible();
    expect(submitButton()).toHaveAccessibleName('Zarezerwuj');
    await fillIn(user);
    expect(
      screen.getByText('czw., 10.12 · 03:00–06:00 · 3 h · BRS-01 · Bristol, Temple Meads'),
    ).toBeVisible();
    expect(screen.getByText('Gotowe do podłączenia')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Zarezerwuj i podłącz' }));

    expect(await confirmation()).toBeVisible();
    expect(router.state.location.pathname).toBe(
      '/reservations/9d2e7c1a-4b3f-4a5e-8c6d-0e1f2a3b4c5d/confirmed',
    );
    expect(bodies).toEqual([
      { chargerId: BRISTOL.id, start: '2026-12-10T03:00:00.000Z', hours: 3, remind: true },
    ]);
  });

  it('says when the reminder goes out, and books without one when it is unticked', async () => {
    const bodies = serveReservations();
    const { user } = await renderForm();
    const reminder = screen.getByRole('checkbox', { name: /Przypomnij mi e-mailem/ });

    expect(reminder).toBeChecked();
    expect(
      screen.getByText(
        '1 h przed startem, na kasia.demo@example.com. Wyprzedzenie zmienisz w Moim koncie.',
      ),
    ).toBeVisible();
    await fillIn(user);
    expect(
      screen.getByText(
        'Wyślemy 1 h przed startem: czw., 10.12, 02:00 czasu UK, na kasia.demo@example.com.',
      ),
    ).toBeVisible();

    await user.click(reminder);
    expect(screen.getByText('Bez przypomnienia.')).toBeVisible();
    await user.click(submitButton());

    await confirmation();
    expect(bodies).toEqual([expect.objectContaining({ remind: false })]);
  });

  it('says when the start is too near for a reminder', async () => {
    serveReservations();
    const { user } = await renderForm();

    await fillIn(user, { day: 'środa, 9 grudnia (dziś)', start: '14:30', hours: '1 h' });

    expect(
      screen.getByText(
        'Start jest za mniej niż 1 h, więc przypomnienie nie wyjdzie — dostaniesz tylko potwierdzenie.',
      ),
    ).toBeVisible();
  });

  it('explains a taken slot with the reservation in the way (409)', async () => {
    serveReservations(() =>
      apiError(409, 'SLOT_TAKEN', {
        conflict: { start: '2026-12-10T04:00:00Z', end: '2026-12-10T06:00:00Z' },
      }),
    );
    const { user } = await renderForm();

    await fillIn(user);
    await user.click(submitButton());

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Ten termin jest już zajęty');
    expect(alert).toHaveTextContent(
      'BRS-01 ma już rezerwację czw., 10.12, 04:00–06:00 czasu UK. Wybierz inną godzinę albo inną ładowarkę.',
    );
    // The car stays away from the charger until another term is picked.
    expect(screen.getByText('Ten termin nie jest dostępny')).toBeVisible();
    expect(submitButton()).toHaveAccessibleName('Zarezerwuj');

    await user.selectOptions(startSelect(), '06:00');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText('Gotowe do podłączenia')).toBeVisible();
  });

  it.each<[ErrorCode, number, string]>([
    ['RESERVATION_IN_PAST', 422, 'Ten termin już minął'],
    ['RESERVATION_TOO_FAR', 422, 'Ten termin jest za daleko'],
    ['INVALID_DURATION', 422, 'Tego terminu nie da się zarezerwować'],
    ['NOT_FOUND', 404, 'Tej ładowarki już nie ma'],
    ['RESERVATIONS_BLOCKED', 403, 'Rezerwacje są chwilowo zablokowane'],
    ['INTERNAL_ERROR', 500, 'Nie udało się zarezerwować'],
  ])('translates the refusal %s', async (code, status, title) => {
    serveReservations(() => apiError(status, code));
    const { user } = await renderForm();

    await fillIn(user);
    await user.click(submitButton());

    expect(await screen.findByRole('alert')).toHaveTextContent(title);
  });

  it('says until when booking is blocked after no-shows (403, D-198)', async () => {
    serveReservations(() =>
      apiError(403, 'RESERVATIONS_BLOCKED', { until: '2026-12-16T13:40:00.000Z' }),
    );
    const { user } = await renderForm();

    await fillIn(user);
    await user.click(submitButton());

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Po 3 nieobecnościach w 30 dni nowe rezerwacje są zablokowane do śr., 16.12, 13:40 czasu UK. Wcześniejsze rezerwacje zostają.',
    );
  });

  it('says when an admin blocked booking, without a date (403, D-209)', async () => {
    serveReservations(() =>
      apiError(403, 'RESERVATIONS_BLOCKED', { reason: 'admin', until: null }),
    );
    const { user } = await renderForm();

    await fillIn(user);
    await user.click(submitButton());

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'To konto zablokował administrator, więc nie można na nim rezerwować.',
    );
  });

  it('says what is missing instead of sending an incomplete form', async () => {
    const bodies = serveReservations();
    const { user } = await renderForm();

    expect(
      screen.getByText('Wybierz jeszcze: ładowarkę, dzień, czas trwania, godzinę'),
    ).toBeVisible();
    await user.click(submitButton());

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

describe('availability calendar', () => {
  const thursday = (hour: string) => `czwartek, 10 grudnia, ${hour}`;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    visitorIn('Europe/London');
  });

  afterEach(() => {
    vi.useRealTimers();
    restoreDeviceZone();
  });

  it('asks for a charger before it shows the booked times', async () => {
    await renderForm();

    expect(screen.getByRole('heading', { name: 'Zajętość: wybierz ładowarkę' })).toBeVisible();
    expect(
      screen.getByText('Wybierz ładowarkę w formularzu, żeby zobaczyć zajęte terminy.'),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: thursday('14:00') })).toBeDisabled();
  });

  it('shows the week of the picked charger, the visitor’s own reservations told apart', async () => {
    const requests = serveBookings(() => [
      { start: '2026-12-10T15:00:00Z', end: '2026-12-10T17:00:00Z', mine: false },
      { start: '2026-12-11T09:00:00Z', end: '2026-12-11T11:00:00Z', mine: true },
    ]);
    const { user } = await renderForm();

    await user.click(screen.getByRole('radio', { name: /Temple Meads/ }));

    expect(
      await screen.findByRole('heading', {
        name: 'Zajętość: BRS-01 · Bristol, Temple Meads',
      }),
    ).toBeVisible();
    expect(await screen.findByText('15:00–17:00')).toBeVisible();
    expect(block('15:00–17:00')).toHaveTextContent('Zajęte');
    expect(block('09:00–11:00')).toHaveTextContent('Twoja');
    expect(screen.getByRole('button', { name: thursday('15:00') })).toBeDisabled();
    expect(requests[0]?.pathname).toBe(`/api/chargers/${BRISTOL.id}/bookings`);
    // The week of the calendar, and the month of the day picker's dots.
    expect(requests.map((request) => Object.fromEntries(request.searchParams))).toEqual(
      expect.arrayContaining([
        { from: '2026-12-07T00:00:00.000Z', to: '2026-12-14T00:00:00.000Z' },
        { from: '2026-12-01T00:00:00.000Z', to: '2027-01-01T00:00:00.000Z' },
      ]) as unknown,
    );
  });

  it('moves between weeks, from this one to the one of the last bookable day', async () => {
    const { user } = await renderForm();
    const next = screen.getByRole('button', { name: 'Następny tydzień' });

    expect(screen.getByText('7–13 grudnia 2026')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Poprzedni tydzień' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    for (let week = 0; week < 4; week++) {
      await user.click(next);
    }

    expect(screen.getByText('4–10 stycznia 2027')).toBeVisible();
    expect(next).toHaveAttribute('aria-disabled', 'true');
    expect(next).toHaveFocus();
    await user.click(next);
    expect(screen.getByText('4–10 stycznia 2027')).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Dziś' }));
    expect(screen.getByText('7–13 grudnia 2026')).toBeVisible();
  });

  it('fills the day and the start in from a free hour and shows the picked term', async () => {
    const { user } = await renderForm();
    await user.click(screen.getByRole('radio', { name: /Temple Meads/ }));

    await user.click(screen.getByRole('button', { name: thursday('14:00') }));
    await user.click(screen.getByRole('button', { name: '3 h' }));

    expect(screen.getByRole('button', { name: 'czwartek, 10 grudnia' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(startSelect()).toHaveDisplayValue('14:00');
    expect(block('14:00–17:00')).toHaveTextContent('Wybrany');
  });

  it('marks a picked term that overlaps a reservation', async () => {
    serveBookings(() => [
      { start: '2026-12-10T15:00:00Z', end: '2026-12-10T17:00:00Z', mine: false },
    ]);
    const { user } = await renderForm();
    await user.click(screen.getByRole('radio', { name: /Temple Meads/ }));
    await screen.findByText('15:00–17:00');

    await user.click(screen.getByRole('button', { name: thursday('14:00') }));
    await user.click(screen.getByRole('button', { name: '3 h' }));

    expect(block('14:00–17:00')).toHaveTextContent('Wybrany (zajęty)');
  });

  it('shows a new reservation as the visitor’s own back in the form after booking it', async () => {
    let bookings: Booking[] = [];
    serveBookings(() => bookings);
    serveReservations();
    const { user, router } = await renderForm();

    await fillIn(user);
    bookings = [{ start: '2026-12-10T03:00:00Z', end: '2026-12-10T06:00:00Z', mine: true }];
    await user.click(submitButton());
    await confirmation();
    await act(() => router.navigate(-1));
    await user.click(await screen.findByRole('radio', { name: /Temple Meads/ }));
    await user.click(
      await screen.findByRole('button', { name: 'czwartek, 10 grudnia, są rezerwacje' }),
    );

    expect(await screen.findByText('03:00–06:00')).toBeVisible();
    expect(block('03:00–06:00')).toHaveTextContent('Twoja');
  });
});

describe('day picker', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    visitorIn('Europe/London');
    serveBookings(() => [
      { start: '2026-12-10T15:00:00Z', end: '2026-12-10T17:00:00Z', mine: false },
      { start: '2026-12-11T23:00:00Z', end: '2026-12-12T01:00:00Z', mine: true },
    ]);
  });

  afterEach(() => {
    vi.useRealTimers();
    restoreDeviceZone();
  });

  const picker = () => within(screen.getByRole('group', { name: 'Dzień' }));
  const dot = (day: HTMLElement) => day.lastElementChild;

  it('marks the days the picked charger has reservations, the visitor’s own in green', async () => {
    const { user } = await renderForm();
    await user.click(screen.getByRole('radio', { name: /Temple Meads/ }));

    const thursday = await picker().findByRole('button', {
      name: 'czwartek, 10 grudnia, są rezerwacje',
    });
    expect(dot(thursday)).toHaveClass('bg-muted-foreground');
    // Over midnight: both days.
    expect(
      dot(picker().getByRole('button', { name: 'piątek, 11 grudnia, są rezerwacje' })),
    ).toHaveClass('bg-clean');
    expect(
      picker().getByRole('button', { name: 'sobota, 12 grudnia, są rezerwacje' }),
    ).toBeVisible();
    expect(picker().getByRole('button', { name: 'niedziela, 13 grudnia' })).toBeVisible();
  });

  it('shows a week of days with their bookings, moving with the availability calendar', async () => {
    const { user } = await renderForm();
    await user.click(screen.getByRole('radio', { name: /Temple Meads/ }));

    await user.click(picker().getByRole('button', { name: 'Tydzień' }));

    expect(picker().getByRole('button', { name: 'Tydzień' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(picker().getByText('7–13 grudnia')).toBeVisible();
    expect(picker().getByRole('button', { name: 'poniedziałek, 7 grudnia' })).toBeDisabled();
    await user.click(
      await picker().findByRole('button', { name: 'czwartek, 10 grudnia, są rezerwacje' }),
    );
    expect(
      picker().getByRole('button', { name: 'czwartek, 10 grudnia, są rezerwacje' }),
    ).toHaveAttribute('aria-pressed', 'true');

    await user.click(picker().getByRole('button', { name: 'Następny tydzień' }));
    expect(picker().getByText('14–20 grudnia')).toBeVisible();
    expect(screen.getByText('14–20 grudnia 2026')).toBeVisible();

    await user.click(picker().getByRole('button', { name: 'Miesiąc' }));
    expect(picker().getByText('grudzień 2026')).toBeVisible();
    expect(
      picker().getByRole('button', { name: 'czwartek, 10 grudnia, są rezerwacje' }),
    ).toHaveAttribute('aria-pressed', 'true');
  });
});

describe('free hours on a phone', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    visitorIn('Europe/London');
  });

  afterEach(() => {
    vi.useRealTimers();
    restoreDeviceZone();
  });

  const card = () => within(screen.getByRole('region', { name: 'Wolne godziny' }));

  it('asks for a charger, then for a day', async () => {
    const { user } = await renderForm();

    expect(card().getByText('Najpierw wybierz ładowarkę.')).toBeVisible();
    await user.click(screen.getByRole('radio', { name: /Temple Meads/ }));

    expect(
      card().getByText('Wybierz dzień w kalendarzu, żeby zobaczyć zajętość ładowarki.'),
    ).toBeVisible();
  });

  it('shows the picked day of the charger as one bar with its reservations and the term', async () => {
    serveBookings(() => [
      { start: '2026-12-10T15:00:00Z', end: '2026-12-10T17:00:00Z', mine: false },
      { start: '2026-12-10T19:00:00Z', end: '2026-12-10T21:00:00Z', mine: true },
    ]);
    const { user } = await renderForm();

    // The dot comes with the month's bookings.
    await user.click(screen.getByRole('radio', { name: /Temple Meads/ }));
    await screen.findByRole('button', { name: 'czwartek, 10 grudnia, są rezerwacje' });
    await fillIn(user, { day: 'czwartek, 10 grudnia, są rezerwacje' });

    expect(card().getByText('czwartek, 10 grudnia · BRS-01')).toBeVisible();
    const bar = await card().findByRole('img', {
      name:
        'Zajętość BRS-01, czwartek, 10 grudnia: Zajęte 15:00–17:00, Twoja 19:00–21:00, ' +
        'Wybrany 03:00–06:00',
    });
    expect(Array.from(bar.children, (block) => (block as HTMLElement).style.left)).toEqual([
      '62.5%',
      '79.1667%',
      '12.5%',
    ]);
  });

  it('hatches the hours of today that are over', async () => {
    const { user } = await renderForm();

    await user.click(screen.getByRole('radio', { name: /Temple Meads/ }));
    await user.click(screen.getByRole('button', { name: 'środa, 9 grudnia (dziś)' }));

    const bar = await card().findByRole('img', {
      name: 'Zajętość BRS-01, środa, 9 grudnia: brak rezerwacji',
    });
    // 13:40 of 24 h.
    expect((bar.firstElementChild as HTMLElement).style.width).toBe('56.9444%');
  });
});

describe('cleanest free window', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    visitorIn('Europe/London');
  });

  afterEach(() => {
    vi.useRealTimers();
    restoreDeviceZone();
  });

  /** Answers `GET /api/chargers/:id/best-window` with what `answer()` gives now; keeps the URLs. */
  function serveFreeWindow(answer: () => BestWindowResponse | undefined): URL[] {
    const requests: URL[] = [];
    server.use(
      http.get(apiUrl('/api/chargers/:id/best-window'), ({ request }) => {
        requests.push(new URL(request.url));
        return HttpResponse.json(answer());
      }),
    );
    return requests;
  }

  const useButton = () => screen.findByRole('button', { name: 'Użyj' });

  it('suggests the cleanest free window of the picked charger and length', async () => {
    const requests = serveFreeWindow(() => bestWindow(3));
    const { user } = await renderForm();

    await user.click(screen.getByRole('button', { name: '3 h' }));
    expect(screen.queryByRole('button', { name: 'Użyj' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: /Temple Meads/ }));

    expect(await useButton()).toHaveAccessibleDescription(
      'Najczystsze wolne okno (3 h): czw., 10.12, 03:00–06:00 · 79%',
    );
    expect(requests.map((url) => [url.pathname, url.searchParams.get('hours')])).toEqual([
      [`/api/chargers/${BRISTOL.id}/best-window`, '3'],
    ]);
  });

  it('puts the window in the form and shows its week', async () => {
    const { user } = await renderForm();
    await user.click(screen.getByRole('radio', { name: /Temple Meads/ }));
    await user.click(screen.getByRole('button', { name: '3 h' }));

    await user.click(await useButton());

    expect(screen.getByRole('button', { name: 'czwartek, 10 grudnia' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(startSelect()).toHaveDisplayValue('03:00');
    expect(block('03:00–06:00')).toHaveTextContent('Wybrany');
  });

  it('moves past a new reservation, back in the form after booking it', async () => {
    let free = bestWindow(3);
    serveFreeWindow(() => free);
    serveReservations();
    const { user, router } = await renderForm();

    await fillIn(user);
    free = {
      generatedAt: NOW.toISOString(),
      stale: false,
      window: {
        start: '2026-12-10T06:00:00Z',
        end: '2026-12-10T09:00:00Z',
        hours: 3,
        cleanShare: 70.65,
      },
    };
    await user.click(submitButton());
    await confirmation();
    await act(() => router.navigate(-1));
    await user.click(await screen.findByRole('radio', { name: /Temple Meads/ }));
    await user.click(screen.getByRole('button', { name: '3 h' }));

    await vi.waitFor(async () =>
      expect(await useButton()).toHaveAccessibleDescription(
        'Najczystsze wolne okno (3 h): czw., 10.12, 06:00–09:00 · 71%',
      ),
    );
  });

  it('shows nothing when the charger has no free window', async () => {
    let asked = false;
    server.use(
      http.get(apiUrl('/api/chargers/:id/best-window'), () => {
        asked = true;
        return apiError(503, 'INSUFFICIENT_DATA');
      }),
    );
    const { user } = await renderForm();

    await user.click(screen.getByRole('radio', { name: /Temple Meads/ }));
    await user.click(screen.getByRole('button', { name: '3 h' }));

    await vi.waitFor(() => expect(asked).toBe(true));
    expect(screen.queryByRole('button', { name: 'Użyj' })).not.toBeInTheDocument();
  });
});

describe('nearest charger', () => {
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

  /** The browser answers the next request for the location with `answer`, a moment later. */
  function locationAnswers(
    answer: { latitude: number; longitude: number } | { code: number },
  ): void {
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: (
          success: (position: { coords: { latitude: number; longitude: number } }) => void,
          failure: (error: { code: number }) => void,
        ) => {
          setTimeout(() => ('code' in answer ? failure(answer) : success({ coords: answer })));
        },
      },
    });
  }

  const radioNames = () =>
    screen.getAllByRole('radio').map((radio) => radio.closest('label')?.textContent ?? '');

  it('sorts the chargers from the visitor and picks the nearest', async () => {
    locationAnswers({ latitude: 52.4862, longitude: -1.8904 });
    const { user } = await renderForm();

    await user.click(screen.getByRole('button', { name: 'Użyj mojej lokalizacji' }));

    expect(
      await screen.findByText('Lokalizacja przybliżona. Najbliżej: Manchester, 113 km.'),
    ).toBeVisible();
    expect(radioNames()).toEqual([
      expect.stringMatching(/^Manchester · .*113 kmNajbliżej Ciebie$/),
      expect.stringMatching(/^Bristol · .*125 km$/),
      expect.stringMatching(/^Cardiff · .*143 km$/),
    ]);
    expect(screen.getByRole('radio', { name: /Manchester/ })).toBeChecked();
    expect(screen.getByText('Pokazujemy 3 najbliższe z 5 ładowarek')).toBeVisible();
    expect(screen.getByText(/Lokalizacja zostaje w przeglądarce/)).toBeVisible();
  });

  it('keeps a charger already picked', async () => {
    locationAnswers({ latitude: 52.4862, longitude: -1.8904 });
    const { user } = await renderForm();
    await user.click(screen.getByRole('radio', { name: /Temple Meads/ }));

    await user.click(screen.getByRole('button', { name: 'Użyj mojej lokalizacji' }));
    await screen.findByText(/^Lokalizacja przybliżona/);

    expect(screen.getByRole('radio', { name: /Temple Meads/ })).toBeChecked();
  });

  it('sorts but picks nothing for a visitor outside the UK', async () => {
    locationAnswers({ latitude: 50.0647, longitude: 19.945 });
    const { user } = await renderForm();

    await user.click(screen.getByRole('button', { name: 'Użyj mojej lokalizacji' }));

    expect(
      await screen.findByText('Planujesz przyjazd? Wybierz ładowarkę na mapie.'),
    ).toBeVisible();
    expect(radioNames()[0]).toMatch(/^Londyn|^London/);
    expect(screen.getAllByRole('radio').some((radio) => (radio as HTMLInputElement).checked)).toBe(
      false,
    );
  });

  it('goes back to the usual order when the location is turned off', async () => {
    locationAnswers({ latitude: 52.4862, longitude: -1.8904 });
    const { user } = await renderForm();
    await user.click(screen.getByRole('button', { name: 'Użyj mojej lokalizacji' }));
    await screen.findByText(/^Lokalizacja przybliżona/);

    await user.click(screen.getByRole('button', { name: 'Wyłącz lokalizację' }));

    expect(screen.getByText('Włącz lokalizację, a pokażemy najbliższą ładowarkę.')).toBeVisible();
    expect(radioNames()[0]).toMatch(/^Bristol/);
    expect(screen.queryByText('Najbliżej Ciebie')).not.toBeInTheDocument();
  });

  it('says when the location is refused', async () => {
    locationAnswers({ code: 1 });
    const { user } = await renderForm();

    await user.click(screen.getByRole('button', { name: 'Użyj mojej lokalizacji' }));

    expect(await screen.findByText(/^Brak dostępu do lokalizacji/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Użyj mojej lokalizacji' })).toBeVisible();
  });
});
