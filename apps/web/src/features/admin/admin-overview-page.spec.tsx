import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { KASIA, signedInAs } from '@/test/accounts';
import { ANNA, OVERVIEW, serveActivity, serveReservations } from '@/test/admin';
import { apiUrl, server } from '@/test/msw-server';
import { renderAppAt } from '@/test/render';

/** The overview, the log below it and the reservations the sidebar counts the no-shows of. */
function serveOverview(answer: Response = HttpResponse.json(OVERVIEW)) {
  server.use(http.get(apiUrl('/api/admin/overview'), () => answer.clone()));
  serveActivity();
  serveReservations();
}

describe('AdminOverviewPage', () => {
  it('sends a guest to sign in and back', async () => {
    const { router } = renderAppAt('/admin');

    await screen.findByRole('heading', { level: 1 });
    expect(router.state.location.pathname).toBe('/login');
    expect(router.state.location.search).toBe('?next=%2Fadmin');
  });

  it('tells an account without the admin role that the panel is not for it', async () => {
    signedInAs(KASIA);
    renderAppAt('/admin');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Tylko dla administratorów' }),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: 'Wróć do aplikacji' })).toHaveAttribute('href', '/');
  });

  it('shows the day’s figures of the API, the database, reservations and e-mails', async () => {
    signedInAs(ANNA);
    serveOverview();
    renderAppAt('/admin');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Przegląd i aktywność' }),
    ).toBeVisible();
    expect(await screen.findByText('18 432')).toBeVisible();
    expect(screen.getByText('99,6% bez błędów · średnio 21 ms')).toBeVisible();
    expect(screen.getByText('6 ms')).toBeVisible();
    expect(screen.getByText('ping · połączenia: 14 · 23 MB')).toBeVisible();
    expect(screen.getByText('trwa teraz: 1 · nieobecności: 1')).toBeVisible();
    expect(screen.getByText('37 / 100')).toBeVisible();
    expect(document.title).toBe('Przegląd i aktywność · EV Charging Planner');
  });

  it('charts the traffic of the last 24 hours with its peaks', async () => {
    signedInAs(ANNA);
    serveOverview();
    renderAppAt('/admin');

    const chart = await screen.findByRole('img', {
      name: /^Wykres słupkowy zapytań do API na godzinę \(UTC\)\./,
    });
    expect(chart).toHaveAccessibleName(
      'Wykres słupkowy zapytań do API na godzinę (UTC). Szczyt: 920 zapytań o 12:00. ' +
        'Najwięcej błędów (9) o 00:00.',
    );
    expect(chart.children).toHaveLength(24);
    expect(chart.lastElementChild).toHaveAttribute('title', '13:00 · zapytania: 300 · błędy: 2');
  });

  it('says how each service is doing', async () => {
    signedInAs(ANNA);
    serveOverview();
    renderAppAt('/admin');

    const services = within(await screen.findByRole('region', { name: 'Usługi' }));
    const item = (name: string) => services.getByText(name).closest('li');
    expect(item('Carbon Intensity API')).toHaveTextContent(
      'działaostatnie pobranie 13:30 · cache 10 min',
    );
    expect(item('API (kontener Docker na Renderze)')).toHaveTextContent(
      'v1.4.0 · uruchomione 8.12 18:40',
    );
    expect(item('Przypomnienia (harmonogram)')).toHaveTextContent(
      'ostatnie uruchomienie 13:30 · wysłane: 3, błędy: 0',
    );
    expect(item('Nieobecności (harmonogram)')).toHaveTextContent('uwagajeszcze się nie uruchomiło');
  });

  it('shows who is signed in and the way back in the sidebar', async () => {
    signedInAs(ANNA);
    serveOverview();
    renderAppAt('/admin');

    expect(await screen.findByText('anna.admin@example.com')).toBeVisible();
    expect(screen.getByText('Anna Kowalczyk')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Przegląd i aktywność' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('button', { name: 'Wyloguj' })).toBeVisible();
  });

  it('offers to try again when the overview cannot be loaded', async () => {
    signedInAs(ANNA);
    serveOverview(
      HttpResponse.json({ error: { code: 'INTERNAL_ERROR', message: 'Boom.' } }, { status: 500 }),
    );
    const { user } = renderAppAt('/admin');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Nie udało się wczytać danych panelu.',
    );
    serveOverview();
    await user.click(screen.getByRole('button', { name: 'Spróbuj ponownie' }));

    expect(await screen.findByText('18 432')).toBeVisible();
  });

  it('leads an admin from the account screen to the panel', async () => {
    signedInAs(ANNA);
    renderAppAt('/account');

    expect(await screen.findByRole('link', { name: 'Otwórz panel admina' })).toHaveAttribute(
      'href',
      '/admin',
    );
  });

  it('has no way into the panel on the account screen of anyone else', async () => {
    signedInAs(KASIA);
    renderAppAt('/account');

    await screen.findByRole('heading', { level: 1, name: 'Moje konto' });
    expect(screen.queryByRole('link', { name: 'Otwórz panel admina' })).not.toBeInTheDocument();
  });
});
