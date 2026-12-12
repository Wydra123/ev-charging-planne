import { THEMES } from '@ev/shared';
import { describe, expect, it } from 'vitest';

import indexCss from '../../index.css?raw';
import tokensCss from './tokens.css?raw';

/** The custom properties each rule of a flat stylesheet declares, keyed by its selector. */
function declaredBySelector(css: string): Map<string, Set<string>> {
  const withoutComments = css.replaceAll(/\/\*[\s\S]*?\*\//g, '');
  const rules = new Map<string, Set<string>>();
  for (const [, selector = '', body = ''] of withoutComments.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    rules.set(selector.trim().replaceAll(/\s+/g, ' '), customProperties(body, /(--[\w-]+)\s*:/g));
  }
  return rules;
}

function customProperties(css: string, pattern: RegExp): Set<string> {
  return new Set([...css.matchAll(pattern)].map(([, name = '']) => name));
}

function lightSelector(theme: string): string {
  // Classic is also the default, when <html> has no data-palette at all.
  return theme === 'classic'
    ? ":root, :root[data-palette='classic']"
    : `:root[data-palette='${theme}']`;
}

function darkSelector(theme: string): string {
  return theme === 'classic'
    ? ":root.dark, :root[data-palette='classic'].dark"
    : `:root[data-palette='${theme}'].dark`;
}

const rules = declaredBySelector(tokensCss);
const classicLight = rules.get(lightSelector('classic')) ?? new Set<string>();

describe('theme tokens', () => {
  it('has a light and a dark block for exactly the themes an account can choose (D-147)', () => {
    const expected = THEMES.flatMap((theme) => [lightSelector(theme), darkSelector(theme)]);

    expect([...rules.keys()].sort()).toEqual(expected.sort());
  });

  it('defines the same colours in every theme and mode', () => {
    expect(classicLight.size).toBeGreaterThan(40);
    for (const [selector, names] of rules) {
      expect([...names].sort(), selector).toEqual([...classicLight].sort());
    }
  });

  it('turns every theme colour into a class, and only those', () => {
    const themeInline = /@theme inline \{([^}]*)\}/.exec(indexCss)?.[1] ?? '';

    const used = customProperties(themeInline, /var\((--[\w-]+)\)/g);

    expect(used.size).toBeGreaterThan(40);
    expect([...used].sort()).toEqual([...classicLight].sort());
  });
});
