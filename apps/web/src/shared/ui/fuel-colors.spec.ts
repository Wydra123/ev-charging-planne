import { FUELS } from '@ev/shared';
import { describe, expect, it } from 'vitest';

import { FUEL_COLORS } from './fuel-colors';

describe('FUEL_COLORS', () => {
  it('has a colour for every fuel the API reports', () => {
    expect(Object.keys(FUEL_COLORS).sort()).toEqual([...FUELS].sort());
  });

  it('uses plain hex colours that an SVG attribute accepts', () => {
    for (const color of Object.values(FUEL_COLORS)) {
      expect(color).toMatch(/^#[0-9A-F]{6}$/i);
    }
  });

  it('gives every fuel its own colour, so no two read the same on a chart', () => {
    const colors = Object.values(FUEL_COLORS).map((color) => color.toUpperCase());

    expect(new Set(colors).size).toBe(colors.length);
  });
});
