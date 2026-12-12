import { act, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { signedInAs } from '@/test/accounts';
import { renderAppAt } from '@/test/render';

function menuButton(): HTMLElement {
  return screen.getByRole('button', { name: 'Menu' });
}

function menu(): HTMLElement {
  return screen.getByRole('navigation', { name: 'Menu' });
}

function menuLinks(): (string | null)[] {
  return within(menu())
    .getAllByRole('link')
    .map((link) => link.textContent);
}

describe('AppHeader', () => {
  describe('menu (narrow screens)', () => {
    it('opens and closes with its button', async () => {
      const { user } = renderAppAt('/window');
      // The menu ends with signing in once the header knows there is no session.
      await screen.findByRole('link', { name: 'Zaloguj się' });

      expect(menuButton()).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByRole('navigation', { name: 'Menu' })).not.toBeInTheDocument();

      await user.click(menuButton());

      expect(menuButton()).toHaveAttribute('aria-expanded', 'true');
      const panel = document.getElementById(menuButton().getAttribute('aria-controls') ?? '');
      expect(panel).toContainElement(menu());
      expect(menuLinks()).toEqual([
        'Miks energii',
        'Okno ładowania',
        'Rezerwacja',
        'Moje rezerwacje',
        'Zaloguj się',
      ]);
      expect(within(menu()).getByRole('link', { name: 'Okno ładowania' })).toHaveAttribute(
        'aria-current',
        'page',
      );

      await user.click(menuButton());

      expect(menuButton()).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByRole('navigation', { name: 'Menu' })).not.toBeInTheDocument();
    });

    it('ends with the account when signed in', async () => {
      signedInAs();
      const { user } = renderAppAt('/window');
      await screen.findByRole('link', { name: 'Moje konto' });

      await user.click(menuButton());

      expect(menuLinks().at(-1)).toBe('Moje konto');
    });

    it('goes to the page picked in the menu and closes', async () => {
      signedInAs();
      const { router, user } = renderAppAt('/window');
      await screen.findByRole('link', { name: 'Moje konto' });

      await user.click(menuButton());
      await user.click(within(menu()).getByRole('link', { name: 'Moje konto' }));

      expect(router.state.location.pathname).toBe('/account');
      expect(await screen.findByRole('heading', { level: 1, name: 'Moje konto' })).toBeVisible();
      expect(menuButton()).toHaveAttribute('aria-expanded', 'false');
    });

    it('closes when the page already open is picked again', async () => {
      const { user } = renderAppAt('/window');

      await user.click(menuButton());
      await user.click(within(menu()).getByRole('link', { name: 'Okno ładowania' }));

      expect(menuButton()).toHaveAttribute('aria-expanded', 'false');
    });

    it('closes when the page changes without it, e.g. with the browser’s back button', async () => {
      signedInAs();
      const { router, user } = renderAppAt('/reservations', '/window');

      await user.click(menuButton());
      await act(() => router.navigate(-1));

      expect(router.state.location.pathname).toBe('/reservations');
      expect(menuButton()).toHaveAttribute('aria-expanded', 'false');
    });

    it('closes with Escape and puts the focus back on its button', async () => {
      const { user } = renderAppAt('/window');

      await user.click(menuButton());
      within(menu()).getByRole('link', { name: 'Rezerwacja' }).focus();
      await user.keyboard('{Escape}');

      expect(menuButton()).toHaveAttribute('aria-expanded', 'false');
      expect(menuButton()).toHaveFocus();
    });
  });

  describe('account', () => {
    it('offers a guest to sign in and come back to the same page', async () => {
      renderAppAt('/window?hours=3');

      expect(await screen.findByRole('link', { name: 'Zaloguj się' })).toHaveAttribute(
        'href',
        '/login?next=%2Fwindow%3Fhours%3D3',
      );
    });

    it('shows the avatar with the initials, leading to the account, when signed in', async () => {
      signedInAs();
      renderAppAt('/window');

      const avatar = await screen.findByRole('link', { name: 'Moje konto' });
      expect(avatar).toHaveTextContent('KD');
      expect(avatar).toHaveAttribute('href', '/account');
      expect(screen.queryByRole('link', { name: 'Zaloguj się' })).not.toBeInTheDocument();
    });
  });

  describe('shadow', () => {
    afterEach(() => {
      Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
    });

    it('appears once the page is scrolled down and goes at the top', () => {
      renderAppAt('/window');
      const header = screen.getByRole('banner');
      expect(header).toHaveAttribute('data-scrolled', 'false');

      Object.defineProperty(window, 'scrollY', { value: 120, configurable: true });
      fireEvent.scroll(window);
      expect(header).toHaveAttribute('data-scrolled', 'true');

      Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
      fireEvent.scroll(window);
      expect(header).toHaveAttribute('data-scrolled', 'false');
    });
  });
});
