import type { ErrorCode, Reservation } from '@ev/shared';
import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { downloadFile } from '@/lib/download';
import { signedInAs } from '@/test/accounts';
import { CHARGERS } from '@/test/chargers';
import { apiUrl, server } from '@/test/msw-server';
import { renderAppAt } from '@/test/render';
import { restoreDeviceZone, visitorIn } from '@/test/time-zone';

// Files are not saved in tests; the export's content is checked on the way out.
vi.mock('@/lib/download', () => ({ downloadFile: vi.fn() }));

/** Wednesday 9 December 2026, 13:40 UK time: the design's moment. */
const NOW = new Date('2026-12-09T13:40:00Z');

let nextId = 0;

function reservationAt(
  code: string,
  start: string,
  end: string,
  overrides: Partial<Reservation> = {},
): Reservation {
  const charger = CHARGERS.find((option) => option.code === code);
  if (!charger) {
    throw new Error(`No charger ${code}`);
  }
  nextId += 1;
  return {
    id: `00000000-0000-4000-8000-${String(nextId).padStart(12, '0')}`,
    charger: { id: charger.id, code: charger.code, name: charger.name, city: charger.city },
    start,
    end,
    status: 'ACTIVE',
    createdAt: '2026-12-01T10:00:00Z',
    cancelledAt: null,
    remindAt: null,
    reminderSentAt: null,
    ...overrides,
  };
}

function cancelled(reservation: Reservation): Reservation {
  return { ...reservation, status: 'CANCELLED', cancelledAt: NOW.toISOString() };
}

// The design's reservations, plus one in progress, in the API's order (by start, D-136).
const LAST_WEEK = cancelled(
  reservationAt('EDI-01', '2026-12-03T08:00:00Z', '2026-12-03T09:00:00Z'),
);
const MONDAY = reservationAt('MAN-01', '2026-12-07T18:00:00Z', '2026-12-07T20:00:00Z');
const NOW_ON = reservationAt('CDF-01', '2026-12-09T13:00:00Z', '2026-12-09T14:00:00Z');
const TONIGHT = reservationAt('LDN-01', '2026-12-09T19:00:00Z', '2026-12-09T21:00:00Z');
const FRIDAY = reservationAt('LDN-01', '2026-12-11T07:00:00Z', '2026-12-11T09:00:00Z');
const SATURDAY = reservationAt('BRS-01', '2026-12-12T16:00:00Z', '2026-12-12T18:00:00Z');
const ALL = [LAST_WEEK, MONDAY, NOW_ON, TONIGHT, FRIDAY, SATURDAY];

/** Answers `GET /api/reservations` with what `reservations()` gives now; counts the requests. */
function serveReservations(reservations: () => Reservation[] | Response) {
  const requests = { count: 0 };
  server.use(
    http.get(apiUrl('/api/reservations'), () => {
      requests.count += 1;
      const answer = reservations();
      return answer instanceof Response ? answer : HttpResponse.json(answer);
    }),
  );
  return requests;
}

/** Answers `DELETE /api/reservations/:id` (204 unless told otherwise) and keeps the ids. */
function serveCancel(answer?: () => Response): string[] {
  const ids: string[] = [];
  server.use(
    http.delete(apiUrl('/api/reservations/:id'), ({ params }) => {
      ids.push(String(params.id));
      return answer?.() ?? new HttpResponse(null, { status: 204 });
    }),
  );
  return ids;
}

function apiError(status: number, code: ErrorCode): Response {
  return HttpResponse.json({ error: { code, message: 'Refused.' } }, { status });
}

async function renderList() {
  signedInAs();
  const view = renderAppAt('/reservations');
  await screen.findByRole('heading', { level: 1, name: 'Moje rezerwacje' });
  return view;
}

/** A cell's text; its lines (the day and the hours, the charger and its code) apart. */
function cellText(cell: Element): string {
  const lines = [...cell.querySelectorAll(':scope > span')].map((line) => line.textContent);
  return lines.length > 1 ? lines.join(' | ') : (cell.textContent ?? '');
}

/** The text of each body row of the table, cell by cell. */
function rowsOf(tableName: RegExp): string[][] {
  const table = screen.getByRole('table', { name: tableName });
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) => [...row.querySelectorAll('th, td')].map(cellText));
}

const FRIDAY_CANCEL = 'Anuluj rezerwację: pt., 11 grudnia, 07:00–09:00, LDN-01';

describe('ReservationsPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    visitorIn('Europe/London');
  });

  afterEach(() => {
    vi.useRealTimers();
    restoreDeviceZone();
  });

  it('lists what is not over yet, soonest first, with the charger, the length and the status', async () => {
    serveReservations(() => ALL);
    await renderList();

    expect(
      await screen.findByRole('tab', { name: 'Nadchodzące (4)', selected: true }),
    ).toBeVisible();
    expect(screen.getByRole('tab', { name: 'Przeszłe (2)' })).toBeVisible();
    expect(rowsOf(/Nadchodzące/)).toEqual([
      [
        'śr., 9 grudnia | 13:00–14:00',
        'Cardiff · Central Square | CDF-01 · 7,4 kW',
        '1 h',
        'Trwa',
        '',
      ],
      [
        'śr., 9 grudnia | 19:00–21:00',
        'London · King’s Cross Rapid | LDN-01 · 150 kW',
        '2 h',
        'Dziś',
        'Anuluj',
      ],
      [
        'pt., 11 grudnia | 07:00–09:00',
        'London · King’s Cross Rapid | LDN-01 · 150 kW',
        '2 h',
        'Aktywna',
        'Anuluj',
      ],
      [
        'sob., 12 grudnia | 16:00–18:00',
        'Bristol · Temple Meads | BRS-01 · 22 kW',
        '2 h',
        'Aktywna',
        'Anuluj',
      ],
    ]);
    expect(
      screen.getByText('Anulować można tylko rezerwacje, które jeszcze się nie zaczęły.'),
    ).toBeVisible();
  });

  it('shows finished and cancelled reservations in the past tab, latest first, without cancelling', async () => {
    serveReservations(() => ALL);
    const { user } = await renderList();

    await user.click(await screen.findByRole('tab', { name: 'Przeszłe (2)' }));

    expect(rowsOf(/Przeszłe/)).toEqual([
      [
        'pon., 7 grudnia | 18:00–20:00',
        'Manchester · Piccadilly Station | MAN-01 · 50 kW',
        '2 h',
        'Zakończona',
        '',
      ],
      [
        'czw., 3 grudnia | 08:00–09:00',
        'Edinburgh · Waverley Market Street | EDI-01 · 50 kW',
        '1 h',
        'Anulowana',
        '',
      ],
    ]);
  });

  it('cancels a reservation after asking, then shows it among the past ones', async () => {
    let reservations = ALL;
    serveReservations(() => reservations);
    const ids = serveCancel(() => {
      reservations = ALL.map((reservation) =>
        reservation === FRIDAY ? cancelled(FRIDAY) : reservation,
      );
      return new HttpResponse(null, { status: 204 });
    });
    const { user } = await renderList();

    await user.click(await screen.findByRole('button', { name: FRIDAY_CANCEL }));
    const dialog = screen.getByRole('alertdialog', { name: 'Anulować rezerwację?' });
    expect(dialog).toHaveTextContent('pt., 11 grudnia, 07:00–09:00 czasu UK');
    expect(dialog).toHaveTextContent('LDN-01 · London, King’s Cross Rapid');
    expect(dialog).toHaveAccessibleDescription(
      'Termin wróci do puli i ktoś inny będzie mógł go zarezerwować. Tej operacji nie można cofnąć.',
    );
    // Enter on the first focused button must not cancel anything.
    expect(within(dialog).getByRole('button', { name: 'Wróć' })).toHaveFocus();

    await user.click(within(dialog).getByRole('button', { name: 'Anuluj rezerwację' }));

    expect(await screen.findByText('Rezerwacja anulowana')).toBeVisible();
    expect(
      screen.getByText('LDN-01 · pt., 11.12, 07:00–09:00 czasu UK · termin wrócił do puli'),
    ).toBeVisible();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(ids).toEqual([FRIDAY.id]);
    // The row and its button are gone; the focus waits on the tab it was in.
    expect(screen.getByRole('tab', { name: 'Nadchodzące (3)' })).toHaveFocus();
    expect(screen.queryByRole('button', { name: FRIDAY_CANCEL })).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Przeszłe (3)' }));
    expect(rowsOf(/Przeszłe/)[0]).toEqual([
      'pt., 11 grudnia | 07:00–09:00',
      'London · King’s Cross Rapid | LDN-01 · 150 kW',
      '2 h',
      'Anulowana',
      '',
    ]);
  });

  it('keeps the reservation when the driver goes back', async () => {
    serveReservations(() => ALL);
    const ids = serveCancel();
    const { user } = await renderList();

    await user.click(await screen.findByRole('button', { name: FRIDAY_CANCEL }));
    await user.click(screen.getByRole('button', { name: 'Wróć' }));

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(ids).toEqual([]);
    expect(screen.getByRole('button', { name: FRIDAY_CANCEL })).toHaveFocus();
  });

  it('says so when the reservation started in the meantime, and fetches the list again', async () => {
    const requests = serveReservations(() => ALL);
    serveCancel(() => apiError(409, 'RESERVATION_STARTED'));
    const { user } = await renderList();
    await user.click(await screen.findByRole('button', { name: FRIDAY_CANCEL }));
    const before = requests.count;

    await user.click(screen.getByRole('button', { name: 'Anuluj rezerwację' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Ta rezerwacja już się zaczęła, więc nie można jej anulować.',
    );
    expect(screen.getByRole('alertdialog')).toBeVisible();
    await vi.waitFor(() => expect(requests.count).toBeGreaterThan(before));
  });

  it('says so when the server cannot be reached, keeping the dialog for another try', async () => {
    serveReservations(() => ALL);
    serveCancel(() => HttpResponse.error());
    const { user } = await renderList();
    await user.click(await screen.findByRole('button', { name: FRIDAY_CANCEL }));

    await user.click(screen.getByRole('button', { name: 'Anuluj rezerwację' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Nie możemy połączyć się z serwerem. Spróbuj ponownie za chwilę.',
    );
    expect(screen.getByRole('button', { name: 'Anuluj rezerwację' })).toBeVisible();
  });

  it('suggests the charging window when there is nothing ahead, and says what the past tab will hold', async () => {
    const { user } = await renderList();

    expect(await screen.findByText('Brak nadchodzących rezerwacji')).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'Znajdź najczystsze okno i zarezerwuj' }),
    ).toHaveAttribute('href', '/window');

    await user.click(screen.getByRole('tab', { name: 'Przeszłe (0)' }));
    expect(screen.getByText('Brak przeszłych rezerwacji')).toBeVisible();
  });

  it('offers another try when the list cannot be loaded', async () => {
    let fail = true;
    serveReservations(() => (fail ? apiError(500, 'INTERNAL_ERROR') : [TONIGHT]));
    const { user } = await renderList();

    expect(await screen.findByRole('alert')).toHaveTextContent('Nie udało się wczytać rezerwacji.');
    fail = false;
    await user.click(screen.getByRole('button', { name: 'Spróbuj ponownie' }));

    expect(await screen.findByRole('tab', { name: 'Nadchodzące (1)' })).toBeVisible();
  });

  it('leads to a new reservation', async () => {
    const { router, user } = await renderList();

    await user.click(screen.getByRole('link', { name: 'Nowa rezerwacja' }));

    expect(router.state.location.pathname).toBe('/reservations/new');
  });
});

describe('export', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    visitorIn('Europe/London');
    vi.mocked(downloadFile).mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
    restoreDeviceZone();
  });

  /** Name and content of each file saved so far. */
  const saved = () =>
    vi.mocked(downloadFile).mock.calls.map(([name, content]) => ({ name, content }));

  it('saves the reservations still ahead to one calendar file', async () => {
    serveReservations(() => ALL);
    const { user } = await renderList();
    await screen.findByRole('tab', { name: 'Nadchodzące (4)' });

    await user.click(screen.getByRole('button', { name: 'Eksport do kalendarza (.ics)' }));

    const [file] = saved();
    expect(file?.name).toBe('ev-reservations.ics');
    expect(file?.content.match(/^DTSTART:.*$/gm)).toEqual([
      'DTSTART:20261209T130000Z',
      'DTSTART:20261209T190000Z',
      'DTSTART:20261211T070000Z',
      'DTSTART:20261212T160000Z',
    ]);
  });

  it('saves one reservation from its row', async () => {
    serveReservations(() => ALL);
    const { user } = await renderList();

    await user.click(
      await screen.findByRole('button', { name: 'Pobierz .ics: pt., 11 grudnia, 07:00–09:00' }),
    );

    const [file] = saved();
    expect(file?.name).toBe('ev-reservation-LDN-01-2026-12-11.ics');
    expect(file?.content).toContain('DTSTART:20261211T070000Z\r\n');
    expect(file?.content.match(/BEGIN:VEVENT/g)).toHaveLength(1);
  });

  it('saves the whole list as CSV, past reservations too', async () => {
    serveReservations(() => ALL);
    const { user } = await renderList();
    await screen.findByRole('tab', { name: 'Nadchodzące (4)' });

    await user.click(screen.getByRole('button', { name: 'Pobierz CSV z listą rezerwacji' }));

    const [file] = saved();
    expect(file?.name).toBe('ev-reservations.csv');
    // The header and the six reservations, by start.
    const lines = file?.content.trimEnd().split('\r\n') ?? [];
    expect(lines).toHaveLength(7);
    expect(lines[1]).toBe(
      '2026-12-03;08:00;09:00;1;EDI-01;Edinburgh;Waverley Market Street;Anulowana;2026-12-03T08:00:00.000Z;2026-12-03T09:00:00.000Z',
    );
  });

  it('has nothing to export without reservations', async () => {
    serveReservations(() => []);
    await renderList();
    await screen.findByText('Brak nadchodzących rezerwacji');

    expect(screen.getByRole('button', { name: 'Eksport do kalendarza (.ics)' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Pobierz CSV z listą rezerwacji' })).toBeDisabled();
  });
});
