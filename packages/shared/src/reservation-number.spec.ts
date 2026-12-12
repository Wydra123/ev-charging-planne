import { describe, expect, it } from 'vitest';

import { reservationNumber } from './reservation-number';

describe('reservationNumber', () => {
  it('writes the first 20 bits of the id in Crockford’s Base32', () => {
    // 3b0f6 = 00111 01100 00111 10110 = 7, 12 (C), 7, 22 (P)
    expect(reservationNumber('3b0f6a8e-2c1d-4e5f-9a7b-1c2d3e4f5a01')).toBe('R-7C7P');
  });

  it('uses the whole alphabet, without letters that look like digits', () => {
    expect(reservationNumber('00000000-0000-4000-8000-000000000000')).toBe('R-0000');
    expect(reservationNumber('fffff000-0000-4000-8000-000000000000')).toBe('R-ZZZZ');
    expect(reservationNumber('84210000-0000-4000-8000-000000000000')).toBe('R-GGGG');
  });
});
