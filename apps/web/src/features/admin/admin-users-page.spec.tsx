import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { signedInAs } from '@/test/accounts';
import { ANNA, serveReservations, serveUsers, USERS } from '@/test/admin';
import { apiUrl, server } from '@/test/msw-server';
import { renderAppAt } from '@/test/render';

async function list() {
  return within(await screen.findByRole('region', { name: 'Konta użytkowników' }));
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

describe('AdminUsersPage', () => {
  beforeEach(() => {
    // The design's moment: 13:41 UTC on Wednesday 9 Dec, the same on the UK clock.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-09T13:41:07Z'));
    signedInAs(ANNA);
    // The sidebar counts the no-shows on every view of the panel.
    serveReservations();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('lists every account with its role, no-shows, last activity and whether it can book', async () => {
    serveUsers();
    renderAppAt('/admin/users');

    expect(await screen.findByRole('heading', { level: 1, name: 'Użytkownicy' })).toBeVisible();
    const region = await list();
    await region.findByText('ola@example.com');
    expect(rows(region)).toEqual([
      [
        'KDKasia Dąbrowskademokasia@example.com',
        'Użytkownik',
        '9',
        '0 z 9 · 0%',
        'dziś 13:38',
        'Aktywne',
        'Zablokuj',
      ],
      [
        'MLMarek Lismarek@example.com',
        'Użytkownik',
        '4',
        '0 z 4 · 0%',
        'pon., 7.12',
        'Aktywne',
        'Zablokuj',
      ],
      [
        'PPiotrpiotr@example.com',
        'Użytkownik',
        '2',
        '2 z 2 · 100%Uwaga',
        'sob., 5.12',
        'Zablokowaneprzez admina',
        'Odblokuj',
      ],
      [
        'TWTomek Wiśniewskitomek@example.com',
        'Użytkownik',
        '6',
        '3 z 6 · 50%Uwaga',
        'wczoraj 21:04',
        'Zablokowanedo śr., 16.12 · nieobecności',
        'Odblokuj',
      ],
      [
        'OZOla Zielińskaola@example.com',
        'Użytkownik',
        '14',
        '1 z 14 · 7%',
        'dziś 09:12',
        'Aktywne',
        'Zablokuj',
      ],
      [
        'AKAnna Kowalczykanna.admin@example.com',
        'Admin',
        '0',
        '—',
        'dziś 13:39',
        'Aktywne',
        'To Ty',
      ],
    ]);
    expect(document.title).toBe('Użytkownicy · EV Charging Planner');
    expect(screen.getByRole('link', { name: 'Użytkownicy' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('counts the accounts of each tab among those found', async () => {
    serveUsers();
    const { user } = renderAppAt('/admin/users');

    const region = await list();
    const tabs = within(await region.findByRole('group', { name: 'Filtr kont' }));
    await region.findByText('ola@example.com');
    expect(tabs.getAllByRole('button').map((tab) => tab.textContent)).toEqual([
      'Wszyscy (6)',
      'Admini (1)',
      'Z nieobecnościami (2)',
      'Zablokowani (2)',
    ]);

    await user.click(tabs.getByRole('button', { name: 'Zablokowani (2)' }));
    expect(rows(region).map((cells) => cells[0])).toEqual([
      'PPiotrpiotr@example.com',
      'TWTomek Wiśniewskitomek@example.com',
    ]);

    await user.type(region.getByRole('searchbox', { name: 'Szukaj użytkownika' }), 'tomek');
    expect(tabs.getByRole('button', { name: 'Wszyscy (1)' })).toBeVisible();
    expect(rows(region)).toHaveLength(1);

    await user.click(tabs.getByRole('button', { name: 'Admini (0)' }));
    expect(region.getByText('Brak kont dla tych filtrów.')).toBeVisible();
  });

  it('states the no-show rule below the list', async () => {
    serveUsers();
    renderAppAt('/admin/users');

    expect(
      await screen.findByText(
        'Zasada: 3 nieobecności w ciągu 30 dni blokują nowe rezerwacje na 7 dni. Blokada nałożona ' +
          'przez admina wylogowuje konto, anuluje jego przyszłe rezerwacje i nie pozwala się ' +
          'zalogować do odblokowania. Konta admina nie da się zablokować z panelu.',
      ),
    ).toBeVisible();
  });

  it('offers to try again when the accounts cannot be loaded', async () => {
    server.use(
      http.get(apiUrl('/api/admin/users'), () =>
        HttpResponse.json({ error: { code: 'INTERNAL_ERROR', message: 'Boom.' } }, { status: 500 }),
      ),
    );
    const { user } = renderAppAt('/admin/users');

    const region = await list();
    expect(await region.findByRole('alert')).toHaveTextContent(
      'Nie udało się wczytać danych panelu.',
    );
    serveUsers(USERS.slice(0, 1));
    await user.click(region.getByRole('button', { name: 'Spróbuj ponownie' }));

    expect(await region.findByText('kasia@example.com')).toBeVisible();
  });

  describe('blocking', () => {
    function account(email: string) {
      const found = USERS.find((each) => each.email === email);
      if (!found) {
        throw new Error(`No fixture ${email}`);
      }
      return found;
    }

    it('blocks a client until unblocked', async () => {
      serveUsers();
      const marek = account('marek@example.com');
      let asked = '';
      server.use(
        http.post(apiUrl('/api/admin/users/:id/block'), ({ params }) => {
          asked = String(params.id);
          return HttpResponse.json({ ...marek, blockedAt: '2026-12-09T13:41:07.000Z' });
        }),
      );
      const { user } = renderAppAt('/admin/users');

      const region = await list();
      await user.click(await region.findByRole('button', { name: 'Zablokuj konto: Marek Lis' }));

      expect(
        await screen.findByText(
          'Zablokowano konto: Marek Lis. Zostało wylogowane, a jego przyszłe rezerwacje anulowane.',
        ),
      ).toBeVisible();
      expect(asked).toBe(marek.id);
      const row = region.getByText('marek@example.com').closest('tr');
      expect(row).toHaveTextContent('Zablokowaneprzez admina');
      expect(region.getByRole('button', { name: 'Odblokuj konto: Marek Lis' })).toBeVisible();
    });

    it('lifts a block after no-shows', async () => {
      serveUsers();
      const tomek = account('tomek@example.com');
      server.use(
        http.post(apiUrl('/api/admin/users/:id/unblock'), () =>
          HttpResponse.json({ ...tomek, reservationsBlockedUntil: null }),
        ),
      );
      const { user } = renderAppAt('/admin/users');

      const region = await list();
      await user.click(
        await region.findByRole('button', { name: 'Odblokuj konto: Tomek Wiśniewski' }),
      );

      expect(await screen.findByText('Odblokowano konto: Tomek Wiśniewski.')).toBeVisible();
      expect(region.getByText('tomek@example.com').closest('tr')).toHaveTextContent('Aktywne');
    });

    it('explains a refusal', async () => {
      serveUsers();
      server.use(
        http.post(apiUrl('/api/admin/users/:id/block'), () =>
          HttpResponse.json(
            { error: { code: 'FORBIDDEN', message: 'Admins cannot be blocked.' } },
            { status: 403 },
          ),
        ),
      );
      const { user } = renderAppAt('/admin/users');

      const region = await list();
      await user.click(
        await region.findByRole('button', { name: 'Zablokuj konto: Ola Zielińska' }),
      );

      expect(await screen.findByText('Konta admina nie da się zablokować.')).toBeVisible();
    });
  });
});
