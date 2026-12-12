import { describe, expect, it } from 'vitest';

import { resolveAppearance } from './appearance';

describe('resolveAppearance', () => {
  it('shows a visitor without an account the classic theme in the system mode', () => {
    expect(resolveAppearance(null, false)).toEqual({ palette: 'classic', dark: false });
    expect(resolveAppearance(null, true)).toEqual({ palette: 'classic', dark: true });
  });

  it("uses the account's theme", () => {
    expect(resolveAppearance({ theme: 'paris', colorMode: 'light' }, false).palette).toBe('paris');
  });

  it('keeps the light and the dark mode whatever the system says', () => {
    for (const systemPrefersDark of [false, true]) {
      expect(resolveAppearance({ theme: 'sakura', colorMode: 'light' }, systemPrefersDark)).toEqual(
        { palette: 'sakura', dark: false },
      );
      expect(resolveAppearance({ theme: 'sakura', colorMode: 'dark' }, systemPrefersDark)).toEqual({
        palette: 'sakura',
        dark: true,
      });
    }
  });

  it('follows the system in the system mode', () => {
    const account = { theme: 'classic', colorMode: 'system' } as const;

    expect(resolveAppearance(account, false).dark).toBe(false);
    expect(resolveAppearance(account, true).dark).toBe(true);
  });
});
