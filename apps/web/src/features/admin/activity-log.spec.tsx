import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';

import { signedInAs } from '@/test/accounts';
import { ANNA, OVERVIEW, serveActivity, serveReservations } from '@/test/admin';
import { apiUrl, server } from '@/test/msw-server';
import { renderAppAt } from '@/test/render';

async function log() {
  return within(
    await screen.findByRole('region', { name: 'Dziennik aktywności — API i baza danych' }),
  );
}

/** The cells of the log's rows, without the header. */
function rows(region: Awaited<ReturnType<typeof log>>) {
  return region
    .getAllByRole('row')
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    );
}

describe('ActivityLog', () => {
  beforeEach(() => {
    signedInAs(ANNA);
    server.use(http.get(apiUrl('/api/admin/overview'), () => HttpResponse.json(OVERVIEW)));
    serveReservations();
  });

  it('words the latest events with their source, result and who did them', async () => {
    serveActivity();
    renderAppAt('/admin');

    const region = await log();
    await region.findByText('GET /api/energy/best-window');
    expect(rows(region)).toEqual([
      ['13:41:06', 'API', 'GET /api/energy/best-window', '200 · 18 ms', 'gość'],
      ['13:41:02', 'DB', 'INSERT reservations → 23P01 (konflikt) · B-02', 'błąd', 'kasia.nowak'],
      ['13:40:58', 'API', 'POST /api/reservations', '409 · 31 ms', 'kasia.nowak'],
      ['13:40:40', 'AUTH', 'Logowanie', 'OK', 'kasia.nowak'],
      ['13:30:02', 'CRON', 'Przypomnienia: wysłane 3, błędy 0', 'OK', 'system'],
      ['13:30:01', 'MAIL', 'Przypomnienie · R-7KQ2M · A-01', 'OK', 'tomek.wisniewski'],
      ['13:12:00', 'ADMIN', 'Blokada konta marek.zielinski@example.com', 'OK', 'anna.admin'],
    ]);
    expect(region.getByText('anna.admin')).toHaveAttribute('title', 'anna.admin@example.com');
  });

  it('shows the e-mails and the jobs that send them under „Poczta”', async () => {
    const asked = serveActivity();
    const { user } = renderAppAt('/admin');

    const region = await log();
    await region.findByText('Logowanie');
    await user.click(region.getByRole('button', { name: 'Poczta' }));

    expect(region.getByRole('button', { name: 'Poczta' })).toHaveAttribute('aria-pressed', 'true');
    await waitFor(() => expect(rows(region)).toHaveLength(2));
    expect(rows(region).map((cells) => cells[1])).toEqual(['CRON', 'MAIL']);
    expect(asked).toEqual(expect.arrayContaining(['all', 'MAIL', 'CRON']) as unknown);
  });

  it('can stop and resume the live updates', async () => {
    serveActivity();
    const { user } = renderAppAt('/admin');

    const region = await log();
    await user.click(await region.findByRole('button', { name: 'Wstrzymaj' }));
    await user.click(region.getByRole('button', { name: 'Na żywo' }));

    expect(region.getByRole('button', { name: 'Wstrzymaj' })).toBeVisible();
  });

  it('says when a filter has no events', async () => {
    serveActivity([]);
    renderAppAt('/admin');

    expect(await (await log()).findByText('Brak zdarzeń dla tego filtra.')).toBeVisible();
  });

  it('offers to try again when the log cannot be loaded', async () => {
    server.use(
      http.get(apiUrl('/api/admin/activity'), () =>
        HttpResponse.json({ error: { code: 'INTERNAL_ERROR', message: 'Boom.' } }, { status: 500 }),
      ),
    );
    const { user } = renderAppAt('/admin');

    const region = await log();
    expect(await region.findByRole('alert')).toHaveTextContent('Nie udało się wczytać dziennika.');
    serveActivity();
    await user.click(region.getByRole('button', { name: 'Spróbuj ponownie' }));

    expect(await region.findByText('Logowanie')).toBeVisible();
  });
});
