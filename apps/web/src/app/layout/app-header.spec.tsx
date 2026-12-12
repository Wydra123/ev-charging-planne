import { act, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { renderAppAt } from '@/test/render';

function menuButton(): HTMLElement {
  return screen.getByRole('button', { name: 'Menu' });
}

function menu(): HTMLElement {
  return screen.getByRole('navigation', { name: 'Menu' });
}

describe('AppHeader', () => {
  describe('menu (narrow screens)', () => {
    it('opens and closes with its button', async () => {
      const { user } = renderAppAt('/window');

      expect(menuButton()).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByRole('navigation', { name: 'Menu' })).not.toBeInTheDocument();

      await user.click(menuButton());

      expect(menuButton()).toHaveAttribute('aria-expanded', 'true');
      const panel = document.getElementById(menuButton().getAttribute('aria-controls') ?? '');
      expect(panel).toContainElement(menu());
      expect(
        within(menu())
          .getAllByRole('link')
          .map((link) => link.textContent),
      ).toEqual(['Miks energii', 'Okno ładowania', 'Rezerwacja', 'Moje rezerwacje', 'Moje konto']);
      expect(within(menu()).getByRole('link', { name: 'Okno ładowania' })).toHaveAttribute(
        'aria-current',
        'page',
      );

      await user.click(menuButton());

      expect(menuButton()).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByRole('navigation', { name: 'Menu' })).not.toBeInTheDocument();
    });

    it('goes to the page picked in the menu and closes', async () => {
      const { router, user } = renderAppAt('/window');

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
