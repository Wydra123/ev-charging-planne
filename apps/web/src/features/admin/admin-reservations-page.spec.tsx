import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { signedInAs } from '@/test/accounts';
import { ANNA, RESERVATIONS, serveReservations } from '@/test/admin';
import { apiUrl, server } from '@/test/msw-server';
import { renderAppAt } from '@/test/render';

async function list() {
  return within(await screen.findByRole('region', { name: 'Lista rezerwacji' }));
}

/** The text of each cell of the list's rows, without the header. */
function rows(region: Awaited<ReturnType<typeof list>>) {
  return region
    .getAllByRole('row')
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    );
}

describe('AdminReservationsPage', () => {
  beforeEach(() => {
    // The design's moment: 13:41 UTC on Wednesday 9 Dec, the same on the UK clock.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-09T13:41:07Z'));
    signedInAs(ANNA);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('lists every reservation with its client, charger, UK time, arrival and status', async () => {
    serveReservations();
    renderAppAt('/admin/reservations');

    expect(await screen.findByRole('heading', { level: 1, name: 'Rezerwacje' })).toBeVisible();
    const region = await list();
    await region.findByText('R-7YD2');
    expect(rows(region).slice(2, 7)).toEqual([
      [
        'R-FGJY',
        'Kasia Dąbrowskakasia@example.com',
        'LDN-01London',
        'śr., 9.1219:00–21:00',
        'Czekacheck-in od 18:45',
        'Nadchodząca',
        'Anuluj',
      ],
      [
        'R-X09P',
        'Marek Lismarek@example.com',
        'BRS-01Bristol',
        'śr., 9.1212:30–14:30',
        'Potwierdzona12:41 · kod z ładowarki',
        'Trwa',
        '',
      ],
      [
        'R-AAPG',
        'Tomek Wiśniewskitomek@example.com',
        'LDN-01London',
        'śr., 9.1210:00–12:00',
        'Nie przyszedł/-łabrak check-in do 10:15',
        'Nieobecność',
        'Był(a) na miejscu',
      ],
      [
        'R-N7T3',
        'Ola Zielińskaola@example.com',
        'MAN-01Manchester',
        'śr., 9.1208:00–10:00',
        'Potwierdzona07:56 · lokalizacja',
        'Zakończona',
        '',
      ],
      [
        'R-3NXY',
        'Tomek Wiśniewskitomek@example.com',
        'BRS-01Bristol',
        'wt., 8.1209:00–10:00',
        '—anulowana przez użytkownika',
        'Anulowana',
        '',
      ],
    ]);
    expect(document.title).toBe('Rezerwacje · EV Charging Planner');
  });

  it('counts the reservations of each tab and shows the picked one', async () => {
    serveReservations();
    const { user } = renderAppAt('/admin/reservations');

    const region = await list();
    const tabs = within(await region.findByRole('group', { name: 'Filtr statusu' }));
    await region.findByText('R-7YD2');
    expect(tabs.getAllByRole('button').map((tab) => tab.textContent)).toEqual([
      'Wszystkie (9)',
      'Dziś (4)',
      'Nadchodzące (3)',
      'Nieobecności (3)',
      'Anulowane (1)',
    ]);

    await user.click(tabs.getByRole('button', { name: 'Nieobecności (3)' }));

    expect(tabs.getByRole('button', { name: 'Nieobecności (3)' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(rows(region).map((cells) => cells[0])).toEqual(['R-AAPG', 'R-RR14', 'R-HSD1']);
  });

  it('finds reservations by client and charger, and the tabs count only those', async () => {
    serveReservations();
    const { user } = renderAppAt('/admin/reservations');

    const region = await list();
    await region.findByText('R-7YD2');
    await user.type(region.getByRole('searchbox', { name: 'Szukaj rezerwacji' }), 'tomek');
    await user.selectOptions(
      region.getByRole('combobox', { name: 'Ładowarka' }),
      'MAN-01 · Manchester',
    );

    expect(rows(region).map((cells) => cells[0])).toEqual(['R-HSD1']);
    expect(region.getByRole('button', { name: 'Wszystkie (1)' })).toBeVisible();

    await user.click(region.getByRole('button', { name: 'Anulowane (0)' }));
    expect(region.getByText('Brak rezerwacji dla tych filtrów.')).toBeVisible();
  });

  it('shows the number of no-shows next to „Rezerwacje” in the sidebar', async () => {
    serveReservations();
    renderAppAt('/admin/reservations');

    const link = await screen.findByRole('link', { name: /^Rezerwacje/ });
    await waitFor(() => expect(link).toHaveAccessibleName('Rezerwacje (Nieobecności: 3)'));
    expect(link).toHaveAttribute('aria-current', 'page');
  });

  it('offers to try again when the reservations cannot be loaded', async () => {
    server.use(
      http.get(apiUrl('/api/admin/reservations'), () =>
        HttpResponse.json({ error: { code: 'INTERNAL_ERROR', message: 'Boom.' } }, { status: 500 }),
      ),
    );
    const { user } = renderAppAt('/admin/reservations');

    const region = await list();
    expect(await region.findByRole('alert')).toHaveTextContent(
      'Nie udało się wczytać danych panelu.',
    );
    serveReservations(RESERVATIONS.slice(0, 1));
    await user.click(region.getByRole('button', { name: 'Spróbuj ponownie' }));

    expect(await region.findByText('R-7YD2')).toBeVisible();
  });

  describe('actions', () => {
    const noShow = RESERVATIONS[4];
    const upcoming = RESERVATIONS[2];

    it('corrects a no-show and says it no longer counts', async () => {
      serveReservations();
      let asked = '';
      server.use(
        http.post(apiUrl('/api/admin/reservations/:id/attended'), ({ params }) => {
          asked = String(params.id);
          return HttpResponse.json({
            ...noShow,
            status: 'ACTIVE',
            checkedInAt: '2026-12-09T13:41:07.000Z',
            checkInMethod: 'ADMIN',
          });
        }),
      );
      const { user } = renderAppAt('/admin/reservations');

      const region = await list();
      await user.click(await region.findByRole('button', { name: 'Był(a) na miejscu: R-AAPG' }));

      expect(
        await screen.findByText('R-AAPG: oznaczono obecność. Nieobecność nie liczy się do limitu.'),
      ).toBeVisible();
      expect(asked).toBe(noShow?.id);
      const row = region.getByText('R-AAPG').closest('tr');
      expect(row).toHaveTextContent('Potwierdzona13:41 · korekta admina');
      expect(row).toHaveTextContent('Zakończona');
      expect(screen.getByRole('link', { name: 'Rezerwacje (Nieobecności: 2)' })).toBeVisible();
    });

    it('cancels an upcoming reservation and says the client will be e-mailed', async () => {
      serveReservations();
      server.use(
        http.post(apiUrl('/api/admin/reservations/:id/cancel'), () =>
          HttpResponse.json({
            reservation: {
              ...upcoming,
              status: 'CANCELLED',
              cancelledAt: '2026-12-09T13:41:07.000Z',
              cancelledBy: 'ADMIN',
            },
            emailed: true,
          }),
        ),
      );
      const { user } = renderAppAt('/admin/reservations');

      const region = await list();
      await user.click(await region.findByRole('button', { name: 'Anuluj rezerwację R-FGJY' }));

      expect(
        await screen.findByText('Anulowano R-FGJY (Kasia Dąbrowska). Użytkownik dostanie e-mail.'),
      ).toBeVisible();
      const row = region.getByText('R-FGJY').closest('tr');
      expect(row).toHaveTextContent('—anulowana przez admina');
      expect(
        within(row as HTMLElement).queryByRole('button', { name: 'Anuluj rezerwację R-FGJY' }),
      ).not.toBeInTheDocument();
    });

    it('explains a refusal and fetches the list again', async () => {
      let lists = 0;
      server.use(
        http.get(apiUrl('/api/admin/reservations'), () => {
          lists += 1;
          return HttpResponse.json(RESERVATIONS);
        }),
        http.post(apiUrl('/api/admin/reservations/:id/attended'), () =>
          HttpResponse.json({ error: { code: 'SLOT_TAKEN', message: 'Taken.' } }, { status: 409 }),
        ),
      );
      const { user } = renderAppAt('/admin/reservations');

      const region = await list();
      await user.click(await region.findByRole('button', { name: 'Był(a) na miejscu: R-AAPG' }));

      expect(
        await screen.findByText(
          'R-AAPG: ładowarka ma już w tym czasie inną rezerwację, więc obecności nie da się przywrócić.',
        ),
      ).toBeVisible();
      await waitFor(() => expect(lists).toBe(2));
    });
  });
});
