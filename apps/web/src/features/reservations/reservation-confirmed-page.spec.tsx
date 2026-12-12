import type { Reservation } from '@ev/shared';
import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { downloadFile } from '@/lib/download';
import { signedInAs } from '@/test/accounts';
import { CHARGERS } from '@/test/chargers';
import { apiUrl, server } from '@/test/msw-server';
import { renderAppAt } from '@/test/render';
import { restoreDeviceZone, visitorIn } from '@/test/time-zone';

vi.mock('@/lib/download', () => ({ downloadFile: vi.fn() }));

/** Wednesday 9 December 2026, 13:40 UK time: the design's moment. */
const NOW = new Date('2026-12-09T13:40:00Z');

const BRISTOL = CHARGERS.find((charger) => charger.code === 'BRS-01');
if (!BRISTOL) {
  throw new Error('No charger BRS-01');
}

const ID = '9d2e7c1a-4b3f-4a5e-8c6d-0e1f2a3b4c5d';

/** Bristol tomorrow 03:00–06:00 UK time: the cleanest 3 hours of the forecast, as in the design. */
const TONIGHT: Reservation = {
  id: ID,
  charger: { id: BRISTOL.id, code: BRISTOL.code, name: BRISTOL.name, city: BRISTOL.city },
  start: '2026-12-10T03:00:00Z',
  end: '2026-12-10T06:00:00Z',
  status: 'ACTIVE',
  createdAt: NOW.toISOString(),
  cancelledAt: null,
  remindAt: '2026-12-10T02:00:00Z',
  reminderSentAt: null,
  checkedInAt: null,
};

function serveList(reservations: Reservation[]) {
  server.use(http.get(apiUrl('/api/reservations'), () => HttpResponse.json(reservations)));
}

async function renderConfirmed(reservation: Reservation = TONIGHT) {
  signedInAs();
  serveList([reservation]);
  const view = renderAppAt(`/reservations/${reservation.id}/confirmed`);
  await screen.findByText('Numer rezerwacji');
  return view;
}

/** Stands in for `matchMedia`, which jsdom lacks, with the system asking for less motion. */
function askForLessMotion() {
  window.matchMedia = (query: string) =>
    ({
      media: query,
      matches: query === '(prefers-reduced-motion: reduce)',
      addEventListener: () => {},
      removeEventListener: () => {},
      // The members the hook reads; the rest of MediaQueryList is never used.
    }) as unknown as MediaQueryList;
}

describe('ReservationConfirmedPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    visitorIn('Europe/London');
  });

  afterEach(() => {
    vi.useRealTimers();
    restoreDeviceZone();
    Reflect.deleteProperty(window, 'matchMedia');
  });

  it('shows the reservation, its clean share against charging right away, and its number', async () => {
    await renderConfirmed();

    expect(screen.getByRole('heading', { name: 'Ładowarka czeka na Ciebie' })).toBeVisible();
    expect(screen.getByText('13 h 20 min')).toBeVisible();
    // The power comes with the list of chargers, which may answer after the reservations.
    expect(await screen.findByText('BRS-01 · Bristol, Temple Meads · 22 kW')).toBeVisible();
    expect(screen.getByText('czw., 10.12, 03:00–06:00 · 3 h')).toBeVisible();
    // 79.2% against 50.7% from 14:00 (the oracle of the window page).
    expect(await screen.findByText('79,2%', { exact: false })).toHaveTextContent(
      '79,2% (+28,5 pp vs od razu)',
    );
    // Crockford Base32 of the id's first 20 bits, 0x9d2e7 (D-191).
    expect(screen.getByText('R-KMQ7')).toBeVisible();
    expect(
      within(screen.getByRole('main')).getByRole('link', { name: 'Moje rezerwacje' }),
    ).toHaveAttribute('href', '/reservations');
  });

  it('plays the plug-in once, then says when the energy flows', async () => {
    await renderConfirmed();

    expect(screen.getByText('Łączenie z ładowarką BRS-01…')).toBeVisible();
    expect(
      screen.getByRole('img', {
        name: 'Animacja: auto podłącza się do ładowarki BRS-01 i zaczyna pobierać czystą energię',
      }),
    ).toBeVisible();

    // The design's timing: plugged in 2.5 s after the screen opens.
    expect(await screen.findByText('Połączono · energia popłynie o 03:00')).toBeVisible();
    expect(screen.getByText('Gotowe do ładowania')).toBeInTheDocument();
    expect(screen.getByText('Ładowanie 03:00–06:00')).toBeVisible();
  });

  it('shows the picture plugged in at once when the system asks for less motion', async () => {
    askForLessMotion();
    await renderConfirmed();

    expect(screen.getByText('Połączono · energia popłynie o 03:00')).toBeVisible();
    expect(screen.queryByText('Łączenie z ładowarką BRS-01…')).not.toBeInTheDocument();
    expect(document.querySelector('animateMotion')).toBeNull();
  });

  it('gives the day of a reservation further ahead, beyond the forecast', async () => {
    await renderConfirmed({
      ...TONIGHT,
      start: '2026-12-20T15:00:00Z',
      end: '2026-12-20T16:00:00Z',
    });

    expect(screen.getByText('11 d 1 h')).toBeVisible();
    expect(
      await screen.findByText('Prognoza sięga 48 h naprzód — udział pokażemy bliżej terminu.'),
    ).toBeVisible();
  });

  it('adds the reservation to a calendar as an .ics file', async () => {
    vi.mocked(downloadFile).mockClear();
    const { user } = await renderConfirmed();

    await user.click(screen.getByRole('button', { name: 'Dodaj do kalendarza (.ics)' }));

    expect(vi.mocked(downloadFile)).toHaveBeenCalledWith(
      'ev-reservation-BRS-01-2026-12-10.ics',
      expect.stringContaining(ID),
      'text/calendar;charset=utf-8',
    );
  });

  it('says so when the reservation was cancelled', async () => {
    await renderConfirmed({ ...TONIGHT, status: 'CANCELLED', cancelledAt: NOW.toISOString() });

    expect(screen.getByRole('heading', { name: 'Ta rezerwacja jest anulowana' })).toBeVisible();
    expect(screen.getAllByText('Rezerwacja anulowana')).toHaveLength(2);
    expect(screen.queryByText('Start za')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Dodaj do kalendarza (.ics)' }),
    ).not.toBeInTheDocument();
  });

  it('says when the reservation is not on the account', async () => {
    signedInAs();
    serveList([]);
    renderAppAt(`/reservations/${ID}/confirmed`);

    expect(await screen.findByRole('heading', { name: 'Nie ma takiej rezerwacji' })).toBeVisible();
    expect(
      within(screen.getByRole('main')).getByRole('link', { name: 'Moje rezerwacje' }),
    ).toBeVisible();
  });
});
