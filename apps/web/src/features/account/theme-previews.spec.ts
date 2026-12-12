import { THEMES } from '@ev/shared';
import { describe, expect, it } from 'vitest';

import tokensCss from '@/shared/ui/tokens.css?raw';

import { THEME_COLORS } from './theme-previews';

/** A colour of tokens.css in the block of `theme` and `mode`. */
function token(theme: string, mode: 'light' | 'dark', name: string): string | undefined {
  const selector = `:root[data-palette='${theme}']${mode === 'dark' ? '.dark' : ''}`;
  const block = tokensCss.split('}').find((rule) => rule.includes(`${selector} {`));
  return new RegExp(`${name}:\\s*([^;]+);`).exec(block ?? '')?.[1];
}

describe('THEME_COLORS', () => {
  it.each(
    THEMES.flatMap((theme) => (['light', 'dark'] as const).map((mode) => [theme, mode] as const)),
  )('draws %s in %s mode with the colours of tokens.css', (theme, mode) => {
    expect(THEME_COLORS[theme][mode]).toEqual({
      bg: token(theme, mode, '--bg'),
      ink: token(theme, mode, '--ink'),
      cta: token(theme, mode, '--cta'),
      accent: token(theme, mode, '--accent'),
    });
  });
});
