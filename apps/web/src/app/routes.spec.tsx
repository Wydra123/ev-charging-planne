import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import pl from '@/i18n/pl.json';
import { signedInAs } from '@/test/accounts';
import { renderAppAt } from '@/test/render';

import { MAIN_NAV } from './layout/nav-items';

function mainNav(): HTMLElement {
  return screen.getByRole('navigation', { name: 'Główna nawigacja' });
}

describe('routes', () => {
  it.each([
    ['/', pl.mix.title],
    ['/window', pl.window.title],
  ])('shows the page of %s inside the app layout, to a guest too', async (path, title) => {
    renderAppAt(path);

    expect(await screen.findByRole('heading', { level: 1, name: title })).toBeInTheDocument();
    expect(mainNav()).toBeInTheDocument();
  });

  it.each([
    ['/reservations', 'Moje rezerwacje'],
    ['/reservations/new', pl.reservation.title],
    ['/account', 'Moje konto'],
  ])('shows the page of %s inside the app layout when signed in', async (path, title) => {
    signedInAs();

    renderAppAt(path);

    expect(await screen.findByRole('heading', { level: 1, name: title })).toBeInTheDocument();
    expect(mainNav()).toBeInTheDocument();
  });

  it.each([
    ['/reservations', '?next=%2Freservations'],
    ['/reservations/new?charger=LDN-01', '?next=%2Freservations%2Fnew%3Fcharger%3DLDN-01'],
    ['/account', '?next=%2Faccount'],
  ])('sends a guest from %s to sign in first', async (path, search) => {
    const { router } = renderAppAt(path);

    expect(await screen.findByRole('heading', { level: 2, name: 'Zaloguj się' })).toBeVisible();
    expect(router.state.location).toMatchObject({ pathname: '/login', search });
  });

  it('shows the login page without the app header', async () => {
    renderAppAt('/login');

    expect(await screen.findByRole('heading', { level: 2, name: 'Zaloguj się' })).toBeVisible();
    expect(screen.queryByRole('banner')).not.toBeInTheDocument();
  });

  it('shows a not-found page with a way back for an unknown address', async () => {
    const { router, user } = renderAppAt('/no-such-page');

    expect(await screen.findByRole('heading', { name: 'Nie ma takiej strony' })).toBeVisible();
    await user.click(screen.getByRole('link', { name: 'Wróć do miksu energii' }));

    expect(router.state.location.pathname).toBe('/');
    expect(await screen.findByRole('heading', { level: 1, name: pl.mix.title })).toBeVisible();
  });

  it.each([
    ['/', 'Miks energii'],
    ['/window', 'Okno ładowania'],
    ['/reservations/new', 'Rezerwacja'],
    ['/reservations', 'Moje rezerwacje'],
  ])('marks only the current page of %s in the navigation', async (path, current) => {
    signedInAs();
    renderAppAt(path);
    await screen.findByRole('heading', { level: 1 });

    for (const item of MAIN_NAV) {
      const label = pl.nav[item.label];
      const link = within(mainNav()).getByRole('link', { name: label });
      if (label === current) {
        expect(link).toHaveAttribute('aria-current', 'page');
      } else {
        expect(link, label).not.toHaveAttribute('aria-current');
      }
    }
  });

  it('marks nothing in the navigation on a page outside it', async () => {
    signedInAs();
    renderAppAt('/account');
    await screen.findByRole('heading', { level: 1 });

    expect(within(mainNav()).queryByRole('link', { current: 'page' })).not.toBeInTheDocument();
  });

  it('opens a page from the navigation', async () => {
    signedInAs();
    const { router, user } = renderAppAt('/window');

    await user.click(within(mainNav()).getByRole('link', { name: 'Moje rezerwacje' }));

    expect(router.state.location.pathname).toBe('/reservations');
    expect(await screen.findByRole('heading', { level: 1, name: 'Moje rezerwacje' })).toBeVisible();
  });
});
