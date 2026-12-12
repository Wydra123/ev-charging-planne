import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';

import { KASIA } from '@/test/accounts';
import { apiUrl, server } from '@/test/msw-server';
import { renderAppAt } from '@/test/render';

describe('SessionCard', () => {
  let signedIn: boolean;

  beforeEach(() => {
    signedIn = true;
    server.use(
      http.get(apiUrl('/api/me'), () =>
        signedIn
          ? HttpResponse.json(KASIA)
          : HttpResponse.json(
              { error: { code: 'UNAUTHENTICATED', message: 'Sign in to continue.' } },
              { status: 401 },
            ),
      ),
      // The mix page still shows the API health line (until T5.6).
      http.get(apiUrl('/api/health'), () =>
        HttpResponse.json({ status: 'ok', db: 'ok', version: '1.0.0' }),
      ),
    );
  });

  it('signs out and goes to the energy mix as a guest', async () => {
    let contentType: string | null = null;
    server.use(
      http.post(apiUrl('/api/auth/logout'), ({ request }) => {
        contentType = request.headers.get('Content-Type');
        signedIn = false;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { router, user } = renderAppAt('/account');

    await user.click(await screen.findByRole('button', { name: 'Wyloguj się' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Miks energii' })).toBeVisible();
    expect(router.state.location.pathname).toBe('/');
    expect(await screen.findByRole('link', { name: 'Zaloguj się' })).toBeVisible();
    // The API's guard against forms of other sites wants JSON even without a body (D-152).
    expect(contentType).toBe('application/json');
  });

  it('stays on the account and says so when signing out fails', async () => {
    server.use(http.post(apiUrl('/api/auth/logout'), () => HttpResponse.error()));
    const { router, user } = renderAppAt('/account');

    await user.click(await screen.findByRole('button', { name: 'Wyloguj się' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Nie udało się wylogować. Spróbuj ponownie.',
    );
    expect(router.state.location.pathname).toBe('/account');
  });
});
