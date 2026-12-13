import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { LANGUAGE_STORAGE_KEY } from '@/i18n/i18n';
import { renderAppAt } from '@/test/render';

/** The switch in the header; the one in the menu stays hidden until the menu opens. */
function headerSwitch(name = 'Język'): HTMLElement {
  return screen.getByRole('group', { name });
}

/** The panel the menu button opens. */
function menuPanel(): HTMLElement {
  const id = screen.getByRole('button', { name: 'Menu' }).getAttribute('aria-controls') ?? '';
  const panel = document.getElementById(id);
  if (!panel) {
    throw new Error(`No menu panel #${id}`);
  }
  return panel;
}

describe('LanguageSwitch', () => {
  it('starts in Polish with Polish pressed', () => {
    renderAppAt('/window');

    expect(within(headerSwitch()).getByRole('button', { name: 'Polski' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(headerSwitch()).getByRole('button', { name: 'English' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('switches the interface to English and remembers the choice', async () => {
    const { user } = renderAppAt('/window');

    await user.click(within(headerSwitch()).getByRole('button', { name: 'English' }));

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'When should you charge for the cleanest energy?',
      }),
    ).toBeVisible();
    expect(screen.getByRole('navigation', { name: 'Main navigation' })).toBeVisible();
    expect(
      within(headerSwitch('Language')).getByRole('button', { name: 'English' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(document.documentElement).toHaveAttribute('lang', 'en');
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('en');
  });

  it('switches from the menu on narrow screens, with the same PL / EN and no visible label', async () => {
    const { user } = renderAppAt('/window');

    await user.click(screen.getByRole('button', { name: 'Menu' }));
    const menuSwitch = within(menuPanel()).getByRole('group', { name: 'Język' });
    expect(
      within(menuSwitch)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['PL', 'EN']);
    expect(within(menuPanel()).queryByText('Język')).not.toBeInTheDocument();
    await user.click(within(menuSwitch).getByRole('button', { name: 'English' }));

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'When should you charge for the cleanest energy?',
      }),
    ).toBeVisible();
    expect(document.documentElement).toHaveAttribute('lang', 'en');
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('en');
  });

  it('names each language in itself, whatever the language of the interface', async () => {
    const { user } = renderAppAt('/window');

    await user.click(within(headerSwitch()).getByRole('button', { name: 'English' }));

    const buttons = within(headerSwitch('Language')).getAllByRole('button');
    expect(buttons.map((button) => [button.getAttribute('aria-label'), button.lang])).toEqual([
      ['Polski', 'pl'],
      ['English', 'en'],
    ]);
    expect(buttons.map((button) => button.textContent)).toEqual(['PL', 'EN']);
  });
});
