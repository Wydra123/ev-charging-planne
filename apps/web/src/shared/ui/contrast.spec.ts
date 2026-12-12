import { THEMES } from '@ev/shared';
import { describe, expect, it } from 'vitest';

import tokensCss from './tokens.css?raw';

type Rgba = [number, number, number, number];

/** `#rrggbb`, `rgb(r g b)` or `rgba(r, g, b, a)` as in tokens.css. */
function parseColor(value: string): Rgba {
  const hex = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(value);
  if (hex) {
    return [...hex.slice(1, 4).map((part) => Number.parseInt(part, 16)), 1] as Rgba;
  }
  const parts = /^rgba?\(([^)]*)\)$/
    .exec(value)?.[1]
    ?.split(/[\s,/]+/)
    .map(Number);
  if (!parts || parts.length < 3) {
    throw new Error(`Not a colour: ${value}`);
  }
  return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0, parts[3] ?? 1];
}

/** A colour with transparency as it shows over an opaque one. */
function over([r, g, b, a]: Rgba, [br, bg, bb]: Rgba): Rgba {
  return [r * a + br * (1 - a), g * a + bg * (1 - a), b * a + bb * (1 - a), 1];
}

/** WCAG 2 relative luminance. */
function luminance([r, g, b]: Rgba): number {
  const channel = (value: number) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(text: Rgba, background: Rgba): number {
  const [light, dark] = [luminance(text), luminance(background)].sort((a, b) => b - a);
  return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05);
}

/** The colours of one theme and mode, by name without `--`. */
function colorsOf(theme: string, dark: boolean): Map<string, Rgba> {
  const selector = `:root[data-palette='${theme}']${dark ? '.dark' : ''} {`;
  const block = tokensCss.split('}').find((rule) => rule.includes(selector)) ?? '';
  return new Map(
    [...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, name = '', value = '']) => [
      name,
      parseColor(value.trim()),
    ]),
  );
}

const WHITE: Rgba = [255, 255, 255, 1];

/**
 * Text and the background it is put on in the app, by token (or white), with the minimum ratio:
 * 4.5:1 for text, 3:1 for large text (the design's README; WCAG 1.4.3).
 */
const PAIRS: [text: string, background: string, minimum: number][] = [
  ['ink', 'bg', 4.5],
  ['ink', 'surface', 4.5],
  ['ink', 'chip', 4.5],
  ['muted', 'bg', 4.5],
  ['muted', 'surface', 4.5],
  ['muted', 'chip', 4.5],
  ['cta-ink', 'cta', 4.5],
  ['sel-ink', 'sel-bg', 4.5],
  ['ok-ink', 'ok-bg', 4.5],
  ['err-ink', 'err-bg', 4.5],
  ['err-ink', 'surface', 4.5],
  ['warn-ink', 'warn-bg', 4.5],
  ['today-ink', 'today-bg', 4.5],
  ['busy-ink', 'busy', 4.5],
  ['accent-text', 'surface', 4.5],
  ['hero-ink', 'hero', 4.5],
  ['bg', 'clean', 4.5],
  ['ink', 'cta-tint', 4.5],
  ['ink', 'veil', 4.5],
  ['white', 'danger', 4.5],
  ['white', 'avatar', 4.5],
  // The charging window's 64 px share.
  ['hero-accent', 'hero', 3],
];

describe('contrast of the theme colours', () => {
  const blocks = THEMES.flatMap((theme) => [
    [theme, 'light', false] as const,
    [theme, 'dark', true] as const,
  ]);

  it.each(blocks)('keeps every text readable in %s, %s mode', (theme, _mode, dark) => {
    const colors = colorsOf(theme, dark);
    const color = (name: string): Rgba => {
      const value = name === 'white' ? WHITE : colors.get(name);
      if (!value) {
        throw new Error(`No --${name} in ${theme}`);
      }
      return value;
    };
    // Tints lie on a card; the card is opaque.
    const surface = color('surface');

    const tooLow = PAIRS.flatMap(([text, background, minimum]) => {
      const ratio = contrast(over(color(text), surface), over(color(background), surface));
      return ratio < minimum ? [`${text} on ${background}: ${ratio.toFixed(2)}`] : [];
    });

    expect(tooLow).toEqual([]);
  });
});
