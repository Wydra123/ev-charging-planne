import type { ErrorCode, Me } from '@ev/shared';
import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ENERGY_MIX_QUERY_KEY } from '@/features/energy/use-energy-mix';
import { bestWindowQueryKey } from '@/features/energy/window/use-best-window';
import { KASIA, signedInAs } from '@/test/accounts';
import { MIX } from '@/test/energy-mix';
import { apiUrl, server } from '@/test/msw-server';
import { renderAppAt } from '@/test/render';
import { restoreDeviceZone, visitorIn } from '@/test/time-zone';

const OLA: Me = {
  ...KASIA,
  id: '0b6f4f5e-5d4c-4c3b-9a2a-7e1d2c3b4a59',
  email: 'ola@example.com',
  firstName: 'Ola',
  lastName: null,
  phone: null,
  isDemo: false,
};

type AuthPath = '/api/auth/login' | '/api/auth/register' | '/api/auth/demo';

function apiError(status: number, code: ErrorCode, message: string): Response {
  return HttpResponse.json({ error: { code, message } }, { status });
}

/**
 * A stand-in for the API's sessions: signing in (any way) opens one, and `GET /api/me` answers
 * with the account from then on. Returns what the app sent.
 */
function fakeAuthApi(account: Me = OLA): { path: AuthPath; body: unknown }[] {
  let session: Me | null = null;
  const sent: { path: AuthPath; body: unknown }[] = [];
  const signIn = (path: AuthPath) =>
    http.post(apiUrl(path), async ({ request }) => {
      const text = await request.text();
      sent.push({ path, body: text ? JSON.parse(text) : undefined });
      session = account;
      return HttpResponse.json(account, { status: path === '/api/auth/register' ? 201 : 200 });
    });
  server.use(
    http.get(apiUrl('/api/me'), () =>
      session ? HttpResponse.json(session) : apiError(401, 'UNAUTHENTICATED', 'Sign in.'),
    ),
    signIn('/api/auth/login'),
    signIn('/api/auth/register'),
    signIn('/api/auth/demo'),
  );
  return sent;
}

type User = ReturnType<typeof renderAppAt>['user'];

/** Fills a field in one go: typing key by key is slow, and no test here is about single keys. */
async function fill(user: User, label: string, value: string): Promise<void> {
  await user.click(screen.getByLabelText(label));
  await user.paste(value);
}

async function openRegistration(user: User): Promise<void> {
  await user.click(screen.getByRole('tab', { name: 'Rejestracja' }));
}

describe('LoginPage', () => {
  describe('signing in', () => {
    it('signs in and goes back to the page that asked for it', async () => {
      const sent = fakeAuthApi();
      const { router, user } = renderAppAt('/login?next=%2Freservations');
      await screen.findByRole('heading', { level: 2, name: 'Zaloguj się' });

      await fill(user, 'E-mail', '  Ola@Example.com ');
      await fill(user, 'Hasło', 'Zielone1!');
      await user.click(screen.getByRole('button', { name: 'Zaloguj się' }));

      expect(
        await screen.findByRole('heading', { level: 1, name: 'Moje rezerwacje' }),
      ).toBeVisible();
      expect(router.state.location.pathname).toBe('/reservations');
      // The shared schema trims and lowercases the e-mail before it is sent.
      expect(sent).toEqual([
        { path: '/api/auth/login', body: { email: 'ola@example.com', password: 'Zielone1!' } },
      ]);
    });

    it('brings a guest back to a page that needs an account', async () => {
      fakeAuthApi();
      const { router, user } = renderAppAt('/account');
      await screen.findByRole('heading', { level: 2, name: 'Zaloguj się' });

      await fill(user, 'E-mail', 'ola@example.com');
      await fill(user, 'Hasło', 'Zielone1!');
      await user.click(screen.getByRole('button', { name: 'Zaloguj się' }));

      expect(await screen.findByRole('heading', { level: 1, name: 'Moje konto' })).toBeVisible();
      expect(router.state.location.pathname).toBe('/account');
    });

    it.each([
      ['no page asked for one', '/login'],
      ['the page asked for is on another site', '/login?next=%2F%2Fevil.example'],
    ])('goes to a new reservation when %s', async (_case, path) => {
      fakeAuthApi();
      const { router, user } = renderAppAt(path);

      await fill(user, 'E-mail', 'ola@example.com');
      await fill(user, 'Hasło', 'Zielone1!');
      await user.click(screen.getByRole('button', { name: 'Zaloguj się' }));

      expect(
        await screen.findByRole('heading', { level: 1, name: 'Zarezerwuj ładowarkę' }),
      ).toBeVisible();
      expect(router.state.location.pathname).toBe('/reservations/new');
    });

    it('says so when the e-mail or the password is wrong', async () => {
      server.use(
        http.post(apiUrl('/api/auth/login'), () =>
          apiError(401, 'INVALID_CREDENTIALS', 'Wrong e-mail or password.'),
        ),
      );
      const { router, user } = renderAppAt('/login');

      await fill(user, 'E-mail', 'ola@example.com');
      await fill(user, 'Hasło', 'wrong');
      await user.click(screen.getByRole('button', { name: 'Zaloguj się' }));

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Nieprawidłowy e-mail lub hasło. Spróbuj jeszcze raz.',
      );
      expect(router.state.location.pathname).toBe('/login');
    });

    it('says so when an admin has blocked the account', async () => {
      server.use(
        http.post(apiUrl('/api/auth/login'), () =>
          apiError(403, 'ACCOUNT_BLOCKED', 'This account has been blocked by an admin.'),
        ),
      );
      const { router, user } = renderAppAt('/login');

      await fill(user, 'E-mail', 'ola@example.com');
      await fill(user, 'Hasło', 'Charge#2026');
      await user.click(screen.getByRole('button', { name: 'Zaloguj się' }));

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'To konto zostało zablokowane przez administratora.',
      );
      expect(router.state.location.pathname).toBe('/login');
    });

    it('says so when the server cannot be reached', async () => {
      server.use(http.post(apiUrl('/api/auth/login'), () => HttpResponse.error()));
      const { user } = renderAppAt('/login');

      await fill(user, 'E-mail', 'ola@example.com');
      await fill(user, 'Hasło', 'Zielone1!');
      await user.click(screen.getByRole('button', { name: 'Zaloguj się' }));

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Nie możemy połączyć się z serwerem. Spróbuj ponownie za chwilę.',
      );
    });

    it('checks the fields before sending anything', async () => {
      // No handler for the sign-in: a request would fail the test (test/setup.ts).
      const { user } = renderAppAt('/login');

      await user.click(screen.getByRole('button', { name: 'Zaloguj się' }));

      const email = screen.getByLabelText('E-mail');
      expect(email).toHaveAttribute('aria-invalid', 'true');
      expect(email).toHaveAccessibleDescription('Podaj poprawny adres e-mail.');
      expect(email).toHaveFocus();
      expect(screen.getByLabelText('Hasło')).toHaveAccessibleDescription('Podaj hasło.');
    });

    it('shows and hides the password', async () => {
      const { user } = renderAppAt('/login');
      const password = screen.getByLabelText('Hasło');
      expect(password).toHaveAttribute('type', 'password');

      await user.click(screen.getByRole('button', { name: 'Pokaż hasło' }));

      expect(password).toHaveAttribute('type', 'text');
      await user.click(screen.getByRole('button', { name: 'Ukryj hasło' }));
      expect(password).toHaveAttribute('type', 'password');
    });
  });

  describe('signing up', () => {
    it('creates the account with a first name, e-mail and password and signs it in', async () => {
      const sent = fakeAuthApi();
      const { router, user } = renderAppAt('/login?next=%2Freservations');

      await openRegistration(user);
      expect(screen.getByRole('heading', { level: 2, name: 'Załóż konto' })).toBeVisible();
      await fill(user, 'Imię', ' Ola ');
      await fill(user, 'E-mail', 'ola@example.com');
      await fill(user, 'Hasło', 'Zielone1!');
      await user.click(screen.getByRole('button', { name: 'Załóż konto' }));

      expect(
        await screen.findByRole('heading', { level: 1, name: 'Moje rezerwacje' }),
      ).toBeVisible();
      expect(router.state.location.pathname).toBe('/reservations');
      expect(sent).toEqual([
        {
          path: '/api/auth/register',
          body: { firstName: 'Ola', email: 'ola@example.com', password: 'Zielone1!' },
        },
      ]);
    });

    it('ticks off the password rules as the password is typed', async () => {
      const { user } = renderAppAt('/login');
      await openRegistration(user);
      const rules = () =>
        within(screen.getByRole('list', { name: 'Wymagania hasła' }))
          .getAllByRole('listitem')
          .map((rule) => rule.textContent);

      expect(rules()).toEqual([
        'co najmniej 8 znaków(jeszcze nie)',
        'wielka litera(jeszcze nie)',
        'cyfra(jeszcze nie)',
        'znak specjalny(jeszcze nie)',
      ]);

      await user.type(screen.getByLabelText('Hasło'), 'Zielone1');

      expect(rules()).toEqual([
        'co najmniej 8 znaków(spełnione)',
        'wielka litera(spełnione)',
        'cyfra(spełnione)',
        'znak specjalny(jeszcze nie)',
      ]);
    });

    it('checks the e-mail as soon as the field is left, and clears the error once it is right', async () => {
      const { user } = renderAppAt('/login');
      await openRegistration(user);
      const email = screen.getByLabelText('E-mail');

      // Passing through an empty field is not a mistake yet.
      await user.click(email);
      await user.tab();
      expect(email).not.toHaveAttribute('aria-invalid');

      await user.type(email, 'ola@gmail');
      expect(email).not.toHaveAttribute('aria-invalid');
      await user.tab();

      await waitFor(() => expect(email).toHaveAttribute('aria-invalid', 'true'));
      expect(email).toHaveAccessibleDescription('Podaj poprawny adres e-mail.');

      await user.type(email, '.com');

      await waitFor(() => expect(email).not.toHaveAttribute('aria-invalid'));
    });

    it('does not send a password that breaks a rule', async () => {
      // No handler for the sign-up: a request would fail the test (test/setup.ts).
      const { user } = renderAppAt('/login');
      await openRegistration(user);

      await fill(user, 'Imię', 'Ola');
      await fill(user, 'E-mail', 'ola@example.com');
      await fill(user, 'Hasło', 'zielone1');
      await user.click(screen.getByRole('button', { name: 'Załóż konto' }));

      const password = screen.getByLabelText('Hasło');
      expect(password).toHaveAttribute('aria-invalid', 'true');
      // The description also reads out the checklist, so only a part of it is checked.
      expect(password).toHaveAccessibleDescription(
        /Hasło nie spełnia jeszcze wszystkich wymagań\./,
      );
    });

    it('says so when the e-mail already has an account', async () => {
      server.use(
        http.post(apiUrl('/api/auth/register'), () =>
          apiError(409, 'EMAIL_TAKEN', 'This e-mail is taken.'),
        ),
      );
      const { user } = renderAppAt('/login');
      await openRegistration(user);

      await fill(user, 'Imię', 'Ola');
      await fill(user, 'E-mail', 'ola@example.com');
      await fill(user, 'Hasło', 'Zielone1!');
      await user.click(screen.getByRole('button', { name: 'Załóż konto' }));

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Konto z tym adresem e-mail już istnieje. Zaloguj się.',
      );
    });
  });

  describe('demo account', () => {
    it('enters the demo account and goes on', async () => {
      const sent = fakeAuthApi(KASIA);
      const { router, user } = renderAppAt('/login?next=%2Freservations');

      await user.click(screen.getByRole('button', { name: 'Wejdź na konto demo' }));

      expect(
        await screen.findByRole('heading', { level: 1, name: 'Moje rezerwacje' }),
      ).toBeVisible();
      expect(router.state.location.pathname).toBe('/reservations');
      expect(sent).toEqual([{ path: '/api/auth/demo', body: undefined }]);
    });

    it('says so when the demo account is not there', async () => {
      server.use(
        http.post(apiUrl('/api/auth/demo'), () => apiError(404, 'NOT_FOUND', 'No demo account.')),
      );
      const { user } = renderAppAt('/login');

      await user.click(screen.getByRole('button', { name: 'Wejdź na konto demo' }));

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Konto demo jest chwilowo niedostępne.',
      );
    });
  });

  describe('live figures', () => {
    // The design's moment: 13:40 UK time on 9 December 2026. Only the date is fake, so timers of
    // user-event and MSW keep running.
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(MIX.generatedAt);
      visitorIn('Europe/London');
    });

    afterEach(() => {
      vi.useRealTimers();
      restoreDeviceZone();
    });

    function about(): HTMLElement {
      return screen.getByRole('region', { name: 'O aplikacji' });
    }

    it('shows the clean share of the current half-hour and the cleanest 3-hour window', async () => {
      renderAppAt('/login');

      expect(await within(about()).findByText('Teraz 55,0% czystej energii')).toBeVisible();
      expect(await within(about()).findByText('Najczystsze okno: czw. 03:00–06:00')).toBeVisible();
    });

    it('adds the UK time to the window for a visitor whose clock differs', async () => {
      visitorIn('Europe/Warsaw');

      renderAppAt('/login');

      expect(
        await within(about()).findByText(
          'Najczystsze okno: czw. 04:00–07:00 (03:00–06:00 czasu UK)',
        ),
      ).toBeVisible();
    });

    it('leaves out a figure the API cannot give', async () => {
      server.use(
        http.get(apiUrl('/api/energy/mix'), () =>
          apiError(503, 'UPSTREAM_UNAVAILABLE', 'Carbon Intensity API is down.'),
        ),
        http.get(apiUrl('/api/energy/best-window'), () =>
          apiError(503, 'INSUFFICIENT_DATA', 'No window fits the forecast.'),
        ),
      );

      const { queryClient } = renderAppAt('/login');
      // Both answers have come back, so nothing more is on its way to the panel.
      await waitFor(() => {
        expect(queryClient.getQueryState(ENERGY_MIX_QUERY_KEY)?.status).toBe('error');
        expect(queryClient.getQueryState(bestWindowQueryKey(3))?.status).toBe('error');
      });

      expect(within(about()).queryByRole('list')).not.toBeInTheDocument();
      expect(screen.queryByText(/czystej energii/)).not.toBeInTheDocument();
    });
  });

  it('lets a guest go on without an account', () => {
    renderAppAt('/login');

    expect(
      screen.getByRole('link', {
        name: 'Miks energii i okno ładowania działają bez logowania — przejdź dalej',
      }),
    ).toHaveAttribute('href', '/');
  });

  it('sends a visitor who is signed in already straight on', async () => {
    signedInAs();
    const { router } = renderAppAt('/login?next=%2Faccount');

    expect(await screen.findByRole('heading', { level: 1, name: 'Moje konto' })).toBeVisible();
    expect(router.state.location.pathname).toBe('/account');
  });
});
