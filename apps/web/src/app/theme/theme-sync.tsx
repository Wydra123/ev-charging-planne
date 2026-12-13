import type { Me } from '@ev/shared';
import { useLayoutEffect } from 'react';

import { useMe } from '@/features/account/use-me';

import { type Appearance, resolveAppearance } from './appearance';
import { useSystemDark } from './use-system-dark';

export const APPEARANCE_STORAGE_KEY = 'ev.appearance';

type AccountAppearance = Pick<Me, 'theme' | 'colorMode'>;

export function ThemeSync() {
  const { data: me, isSuccess } = useMe();
  const systemDark = useSystemDark();
  const theme = me?.theme;
  const colorMode = me?.colorMode;

  useLayoutEffect(() => {
    if (!isSuccess) {
      return;
    }
    const account = theme && colorMode ? { theme, colorMode } : null;
    applyAppearance(resolveAppearance(account, systemDark));
    rememberAppearance(account);
  }, [isSuccess, theme, colorMode, systemDark]);

  return null;
}

function applyAppearance({ palette, dark }: Appearance): void {
  const root = document.documentElement;
  root.dataset.palette = palette;
  root.classList.toggle('dark', dark);
}

function rememberAppearance(account: AccountAppearance | null): void {
  try {
    if (account) {
      localStorage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(account));
    } else {
      localStorage.removeItem(APPEARANCE_STORAGE_KEY);
    }
  } catch {}
}
