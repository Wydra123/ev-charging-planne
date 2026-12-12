import type { Me } from '@ev/shared';
import { useLayoutEffect } from 'react';

import { useMe } from '@/features/account/use-me';

import { type Appearance, resolveAppearance } from './appearance';
import { useSystemDark } from './use-system-dark';

/** Where the last account appearance is kept for the boot script in index.html. */
export const APPEARANCE_STORAGE_KEY = 'ev.appearance';

type AccountAppearance = Pick<Me, 'theme' | 'colorMode'>;

/**
 * Keeps <html> in the account's theme and mode (D-147, D-160); renders nothing. A change of the
 * account's data (e.g. saved in „Moje konto”) or of the system's mode repaints the page at once.
 */
export function ThemeSync() {
  const { data: me, isSuccess } = useMe();
  const systemDark = useSystemDark();
  const theme = me?.theme;
  const colorMode = me?.colorMode;

  // A layout effect, so the new look is in place before the browser paints.
  useLayoutEffect(() => {
    // Until the account is known, or when the API cannot be reached, keep what the boot script set
    // from the last visit: falling back to the default would flash it for signed-in users.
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

/** Only the account's choice, nothing personal; a visitor without an account gets the default. */
function rememberAppearance(account: AccountAppearance | null): void {
  try {
    if (account) {
      localStorage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(account));
    } else {
      localStorage.removeItem(APPEARANCE_STORAGE_KEY);
    }
  } catch {
    // Storage switched off by the browser: the next visit starts from the default, nothing breaks.
  }
}
