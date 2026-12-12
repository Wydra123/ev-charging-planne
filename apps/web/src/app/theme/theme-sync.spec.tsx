import type { ColorMode, Me, Theme } from '@ev/shared';
import { act, waitFor } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';

import { apiUrl, server } from '@/test/msw-server';
import { renderWithProviders } from '@/test/render';
import { mockSystemDark } from '@/test/system-dark';

import { APPEARANCE_STORAGE_KEY, ThemeSync } from './theme-sync';

const root = document.documentElement;

function account(theme: Theme, colorMode: ColorMode): Me {
  return {
    id: '7a1c2f4e-3b5d-4c6e-8f90-1a2b3c4d5e6f',
    email: 'kasia@example.com',
    firstName: 'Kasia',
    lastName: null,
    phone: null,
    role: 'USER',
    theme,
    colorMode,
    isDemo: false,
    remindLeadMin: 60,
  };
}

function signedInAs(me: Me): void {
  server.use(http.get(apiUrl('/api/me'), () => HttpResponse.json(me)));
}

function signedOut(): void {
  server.use(
    http.get(apiUrl('/api/me'), () =>
      HttpResponse.json(
        { error: { code: 'UNAUTHENTICATED', message: 'Sign in first.' } },
        { status: 401 },
      ),
    ),
  );
}

/** What the boot script in index.html set from the last visit. */
function pageStartsAs(palette: Theme, dark: boolean): void {
  root.dataset.palette = palette;
  root.classList.toggle('dark', dark);
}

describe('ThemeSync', () => {
  afterEach(() => {
    root.removeAttribute('data-palette');
    root.classList.remove('dark');
    localStorage.clear();
  });

  it('shows a visitor without an account the classic theme, light on a light system', async () => {
    mockSystemDark(false);
    signedOut();
    pageStartsAs('sakura', true);

    renderWithProviders(<ThemeSync />);

    await waitFor(() => expect(root).toHaveAttribute('data-palette', 'classic'));
    expect(root).not.toHaveClass('dark');
  });

  it('shows a visitor without an account the dark mode on a dark system', async () => {
    mockSystemDark(true);
    signedOut();

    renderWithProviders(<ThemeSync />);

    await waitFor(() => expect(root).toHaveAttribute('data-palette', 'classic'));
    expect(root).toHaveClass('dark');
  });

  it("shows the account's theme and mode and keeps them for the next visit", async () => {
    mockSystemDark(false);
    signedInAs(account('sakura', 'dark'));

    renderWithProviders(<ThemeSync />);

    await waitFor(() => expect(root).toHaveAttribute('data-palette', 'sakura'));
    expect(root).toHaveClass('dark');
    expect(JSON.parse(localStorage.getItem(APPEARANCE_STORAGE_KEY) ?? 'null')).toEqual({
      theme: 'sakura',
      colorMode: 'dark',
    });
  });

  it('forgets the kept look for a visitor without an account', async () => {
    mockSystemDark(false);
    localStorage.setItem(APPEARANCE_STORAGE_KEY, '{"theme":"paris","colorMode":"dark"}');
    signedOut();

    renderWithProviders(<ThemeSync />);

    await waitFor(() => expect(root).toHaveAttribute('data-palette', 'classic'));
    expect(localStorage.getItem(APPEARANCE_STORAGE_KEY)).toBeNull();
  });

  it('switches with the system while the account is in the system mode', async () => {
    const system = mockSystemDark(false);
    signedInAs(account('paris', 'system'));

    renderWithProviders(<ThemeSync />);
    await waitFor(() => expect(root).toHaveAttribute('data-palette', 'paris'));
    expect(root).not.toHaveClass('dark');

    act(() => system.setDark(true));
    expect(root).toHaveClass('dark');

    act(() => system.setDark(false));
    expect(root).not.toHaveClass('dark');
  });

  it('stays dark in the dark mode when the system turns light', async () => {
    const system = mockSystemDark(true);
    signedInAs(account('classic', 'dark'));

    renderWithProviders(<ThemeSync />);
    await waitFor(() => expect(root).toHaveAttribute('data-palette', 'classic'));

    act(() => system.setDark(false));
    expect(root).toHaveClass('dark');
  });

  it('keeps the look from the last visit while the account is loading', async () => {
    mockSystemDark(false);
    server.use(
      http.get(apiUrl('/api/me'), async () => {
        await delay('infinite');
        return HttpResponse.json(account('classic', 'light'));
      }),
    );
    pageStartsAs('sakura', true);

    renderWithProviders(<ThemeSync />);
    await act(() => delay(50));

    expect(root).toHaveAttribute('data-palette', 'sakura');
    expect(root).toHaveClass('dark');
  });

  it('keeps the look from the last visit when the API fails', async () => {
    mockSystemDark(false);
    let answered = false;
    server.use(
      http.get(apiUrl('/api/me'), () => {
        answered = true;
        return HttpResponse.json(
          { error: { code: 'INTERNAL_ERROR', message: 'Boom.' } },
          { status: 500 },
        );
      }),
    );
    localStorage.setItem(APPEARANCE_STORAGE_KEY, '{"theme":"sakura","colorMode":"dark"}');
    pageStartsAs('sakura', true);

    renderWithProviders(<ThemeSync />);
    await waitFor(() => expect(answered).toBe(true));
    await act(() => delay(20));

    expect(root).toHaveAttribute('data-palette', 'sakura');
    expect(root).toHaveClass('dark');
    expect(localStorage.getItem(APPEARANCE_STORAGE_KEY)).not.toBeNull();
  });
});
