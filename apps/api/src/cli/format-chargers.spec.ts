import type { Charger } from '@ev/shared';
import { createColors } from 'picocolors';
import { describe, expect, it } from 'vitest';

import { formatChargers } from './format-chargers';

const plain = createColors(false);

const charger: Charger = {
  id: '0424c2bb-5831-4909-b425-27d7482622aa',
  code: 'CDF-01',
  name: 'Central Square',
  city: 'Cardiff',
  address: 'Central Square, Cardiff CF10 1EP',
  lat: 51.4761,
  lng: -3.1792,
  powerKw: 7.4,
};

describe('formatChargers', () => {
  it('shows one row per charger with its power in kW', () => {
    const table = formatChargers([charger], plain);

    expect(table).toMatch(/Code\s*│\s*Name\s*│\s*City\s*│\s*Address\s*│\s*Power/);
    expect(table).toMatch(
      /CDF-01\s*│\s*Central Square\s*│\s*Cardiff\s*│\s*Central Square, Cardiff CF10 1EP\s*│\s*7\.4 kW/,
    );
  });

  it('says so when there are no chargers', () => {
    expect(formatChargers([], plain)).toBe('No chargers.');
  });
});
