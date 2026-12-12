import type { ErrorCode, Me } from '@ev/shared';
import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { KASIA, signedInAs } from '@/test/accounts';
import { apiUrl, server } from '@/test/msw-server';
import { renderAppAt } from '@/test/render';

/** Kasia with an account of her own: the demo account's details are read-only (D-146). */
const OWN: Me = { ...KASIA, isDemo: false };

/** Answers `PATCH /api/me` like the API (D-156), or with `answer`; keeps the bodies. */
function serveUpdates(account: Me, answer?: () => Response): unknown[] {
  const bodies: unknown[] = [];
  server.use(
    http.patch(apiUrl('/api/me'), async ({ request }) => {
      const body = (await request.json()) as Partial<Me>;
      bodies.push(body);
      return answer?.() ?? HttpResponse.json({ ...account, ...body });
    }),
  );
  return bodies;
}

function apiError(status: number, code: ErrorCode): Response {
  return HttpResponse.json({ error: { code, message: 'Refused.' } }, { status });
}

async function renderAccount(me: Me = OWN) {
  signedInAs(me);
  const view = renderAppAt('/account');
  await screen.findByRole('heading', { level: 1, name: 'Moje konto' });
  return view;
}

function personalForm(): HTMLElement {
  return screen.getByRole('form', { name: 'Dane osobowe' });
}

function field(name: string): HTMLInputElement {
  return within(personalForm()).getByRole('textbox', { name });
}

describe('AccountPage', () => {
  it('shows the account’s details, with the e-mail that cannot be changed', async () => {
    await renderAccount();

    expect(within(personalForm()).getByText('Kasia Dąbrowska')).toBeVisible();
    expect(field('Imię')).toHaveValue('Kasia');
    expect(field('Nazwisko')).toHaveValue('Dąbrowska');
    expect(field('Numer telefonu')).toHaveValue('+44 7700 900123');
    expect(field('E-mail')).toHaveValue('kasia.demo@example.com');
    expect(field('E-mail')).toHaveAttribute('readonly');
    expect(field('E-mail')).toHaveAccessibleDescription(
      'To adres logowania i przypomnień — nie można go zmienić.',
    );
    expect(screen.getByRole('heading', { name: 'Personalizacja' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Wyloguj się' })).toBeVisible();
  });

  it('saves only what changed and shows the new name at once', async () => {
    const bodies = serveUpdates(OWN);
    const { user } = await renderAccount();
    const save = screen.getByRole('button', { name: 'Zapisz zmiany' });
    expect(save).toHaveAttribute('aria-disabled', 'true');

    await user.clear(field('Nazwisko'));
    await user.type(field('Nazwisko'), 'Nowak');
    expect(save).toHaveAttribute('aria-disabled', 'false');
    await user.click(save);

    expect(await screen.findByText('Zapisano zmiany')).toBeVisible();
    expect(bodies).toEqual([{ lastName: 'Nowak' }]);
    expect(within(personalForm()).getByText('Kasia Nowak')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Moje konto' })).toHaveTextContent('KN');
    expect(save).toHaveAttribute('aria-disabled', 'true');
  });

  it('clears an emptied phone number', async () => {
    const bodies = serveUpdates(OWN);
    const { user } = await renderAccount();

    await user.clear(field('Numer telefonu'));
    await user.click(screen.getByRole('button', { name: 'Zapisz zmiany' }));

    expect(await screen.findByText('Zapisano zmiany')).toBeVisible();
    expect(bodies).toEqual([{ phone: null }]);
  });

  it('says what is wrong with a phone number and sends nothing', async () => {
    const bodies = serveUpdates(OWN);
    const { user } = await renderAccount();

    await user.type(field('Numer telefonu'), ' ext. 12');
    await user.click(screen.getByRole('button', { name: 'Zapisz zmiany' }));

    expect(field('Numer telefonu')).toHaveAccessibleDescription(
      /Numer może zawierać tylko cyfry, spacje i znak \+ \(7–20 znaków\)\./,
    );
    expect(field('Numer telefonu')).toHaveFocus();
    expect(bodies).toEqual([]);
  });

  it('puts the fields back with „Cofnij zmiany”', async () => {
    const { user } = await renderAccount();

    await user.clear(field('Imię'));
    await user.type(field('Imię'), 'Ola');
    await user.click(screen.getByRole('button', { name: 'Cofnij zmiany' }));

    expect(field('Imię')).toHaveValue('Kasia');
    expect(screen.getByRole('button', { name: 'Zapisz zmiany' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('says so when saving fails, keeping what was typed', async () => {
    serveUpdates(OWN, () => apiError(500, 'INTERNAL_ERROR'));
    const { user } = await renderAccount();

    await user.type(field('Imię'), 'na');
    await user.click(screen.getByRole('button', { name: 'Zapisz zmiany' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Nie udało się zapisać zmian. Spróbuj ponownie.',
    );
    expect(field('Imię')).toHaveValue('Kasiana');
  });

  it('shows the demo account’s details read-only, but lets its look change', async () => {
    await renderAccount(KASIA);

    expect(
      screen.getByText(
        'To wspólne konto demo, więc jego dane są tylko do odczytu. Motyw i tryb możesz zmienić.',
      ),
    ).toBeVisible();
    for (const name of ['Imię', 'Nazwisko', 'Numer telefonu']) {
      expect(field(name), name).toHaveAttribute('readonly');
    }
    expect(screen.queryByRole('button', { name: 'Zapisz zmiany' })).not.toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Ciemny' })).toBeEnabled();
  });

  it('saves a mode as soon as it is picked', async () => {
    const bodies = serveUpdates(OWN);
    const { user } = await renderAccount();
    const modes = screen.getByRole('group', { name: 'Tryb' });
    expect(within(modes).getByRole('radio', { name: 'Systemowy' })).toBeChecked();

    await user.click(within(modes).getByRole('radio', { name: 'Ciemny' }));

    expect(within(modes).getByRole('radio', { name: 'Ciemny' })).toBeChecked();
    await vi.waitFor(() => expect(bodies).toEqual([{ colorMode: 'dark' }]));
  });

  it('saves a theme, and goes back to the previous one when the API refuses', async () => {
    const bodies = serveUpdates(OWN, () => apiError(500, 'INTERNAL_ERROR'));
    const { user } = await renderAccount();
    const themes = screen.getByRole('group', { name: 'Kolory' });

    await user.click(within(themes).getByRole('radio', { name: /Sakura/ }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Nie udało się zapisać wyglądu. Spróbuj ponownie.',
    );
    expect(bodies).toEqual([{ theme: 'sakura' }]);
    expect(within(themes).getByRole('radio', { name: /Klasyczny/ })).toBeChecked();
    expect(within(themes).getByRole('radio', { name: /Sakura/ })).not.toBeChecked();
  });

  describe('notifications (D-193)', () => {
    /** Answers `PATCH /api/me/notifications` like the API, or with `answer`; keeps the bodies. */
    function serveNotifications(account: Me, answer?: () => Response): unknown[] {
      const bodies: unknown[] = [];
      server.use(
        http.patch(apiUrl('/api/me/notifications'), async ({ request }) => {
          const body = (await request.json()) as Pick<Me, 'remindLeadMin'>;
          bodies.push(body);
          return answer?.() ?? HttpResponse.json({ ...account, ...body });
        }),
      );
      return bodies;
    }

    it('picks how early to remind, and turns reminders off and on with that lead', async () => {
      const bodies = serveNotifications(OWN);
      const { user } = await renderAccount();
      const reminders = screen.getByRole('switch', { name: /Przypomnienia e-mail/ });
      expect(reminders).toBeChecked();
      expect(reminders).toHaveTextContent('1 h przed startem');

      await user.click(screen.getByRole('button', { name: '2 h' }));
      expect(screen.getByRole('button', { name: '2 h' })).toHaveAttribute('aria-pressed', 'true');
      expect(reminders).toHaveTextContent('2 h przed startem');

      await user.click(reminders);
      expect(reminders).not.toBeChecked();
      expect(reminders).toHaveTextContent('Wyłączone — nie wyślemy przypomnień');
      expect(screen.queryByRole('group', { name: 'Kiedy przypomnieć' })).not.toBeInTheDocument();

      await user.click(reminders);
      expect(reminders).toHaveTextContent('2 h przed startem');
      await vi.waitFor(() =>
        expect(bodies).toEqual([
          { remindLeadMin: 120 },
          { remindLeadMin: null },
          { remindLeadMin: 120 },
        ]),
      );
    });

    it('goes back when the API refuses', async () => {
      serveNotifications(OWN, () => apiError(500, 'INTERNAL_ERROR'));
      const { user } = await renderAccount();

      await user.click(screen.getByRole('button', { name: '24 h' }));

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Nie udało się zapisać ustawień przypomnień. Spróbuj ponownie.',
      );
      expect(screen.getByRole('button', { name: '1 h' })).toHaveAttribute('aria-pressed', 'true');
    });
  });
});
