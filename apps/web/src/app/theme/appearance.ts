import { type ColorMode, DEFAULT_COLOR_MODE, DEFAULT_THEME, type Me, type Theme } from '@ev/shared';

/** What the page looks like: the palette (`data-palette` on <html>) and dark mode (`.dark`). */
export interface Appearance {
  palette: Theme;
  dark: boolean;
}

/**
 * The appearance of the page (D-147): the account's theme and mode, or the classic theme in the
 * system mode for a visitor without an account. The system mode follows the operating system.
 */
export function resolveAppearance(
  account: Pick<Me, 'theme' | 'colorMode'> | null,
  systemPrefersDark: boolean,
): Appearance {
  const theme: Theme = account?.theme ?? DEFAULT_THEME;
  const mode: ColorMode = account?.colorMode ?? DEFAULT_COLOR_MODE;
  return { palette: theme, dark: mode === 'dark' || (mode === 'system' && systemPrefersDark) };
}
