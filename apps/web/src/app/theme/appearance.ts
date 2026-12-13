import { type ColorMode, DEFAULT_COLOR_MODE, DEFAULT_THEME, type Me, type Theme } from '@ev/shared';

export interface Appearance {
  palette: Theme;
  dark: boolean;
}

export function resolveAppearance(
  account: Pick<Me, 'theme' | 'colorMode'> | null,
  systemPrefersDark: boolean,
): Appearance {
  const theme: Theme = account?.theme ?? DEFAULT_THEME;
  const mode: ColorMode = account?.colorMode ?? DEFAULT_COLOR_MODE;
  return { palette: theme, dark: mode === 'dark' || (mode === 'system' && systemPrefersDark) };
}
