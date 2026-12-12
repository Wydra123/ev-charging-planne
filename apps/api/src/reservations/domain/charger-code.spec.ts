import { describe, expect, it } from 'vitest';

import {
  CHARGER_CODE_PERIOD_MS,
  chargerCode,
  chargerCodeValidUntil,
  isChargerCode,
} from './charger-code';

// The SHA-256 key of the RFC 6238 test vectors. At 59 s (step 1 of 30 s) the 8-digit code there is
// 46119246; the same step here (5 min to 10 min) gives its last 4 digits.
const RFC_SECRET = '12345678901234567890123456789012';

const SECRET = 'b9d5c0d4-2f8e-4a51-9b61-3f0c2a7e8d11';
const AT = new Date('2027-01-10T08:52:00.000Z');

describe('chargerCode', () => {
  it('matches the RFC 6238 test vector, cut to 4 digits', () => {
    expect(chargerCode(RFC_SECRET, new Date(CHARGER_CODE_PERIOD_MS))).toBe('9246');
    expect(chargerCode(RFC_SECRET, new Date(2 * CHARGER_CODE_PERIOD_MS - 1))).toBe('9246');
  });

  it('has 4 digits, the same within 5 minutes and another in the next 5', () => {
    const code = chargerCode(SECRET, AT);

    expect(code).toMatch(/^\d{4}$/);
    expect(chargerCode(SECRET, new Date('2027-01-10T08:54:59.999Z'))).toBe(code);
    expect(chargerCode(SECRET, new Date('2027-01-10T08:55:00.000Z'))).not.toBe(code);
  });

  it('differs between chargers', () => {
    expect(chargerCode('another secret', AT)).not.toBe(chargerCode(SECRET, AT));
  });
});

describe('isChargerCode', () => {
  const code = chargerCode(SECRET, AT);

  it('accepts the code of now and of the previous 5 minutes', () => {
    expect(isChargerCode(SECRET, code, AT)).toBe(true);
    expect(isChargerCode(SECRET, code, new Date('2027-01-10T08:59:59.999Z'))).toBe(true);
  });

  it('rejects an older code, another charger’s code and anything else', () => {
    expect(isChargerCode(SECRET, code, new Date('2027-01-10T09:00:00.000Z'))).toBe(false);
    expect(isChargerCode('another secret', code, AT)).toBe(false);
    expect(isChargerCode(SECRET, `${code}0`, AT)).toBe(false);
    expect(isChargerCode(SECRET, '', AT)).toBe(false);
  });
});

describe('chargerCodeValidUntil', () => {
  it('is the end of the code’s 5-minute step', () => {
    expect(chargerCodeValidUntil(AT)).toEqual(new Date('2027-01-10T08:55:00.000Z'));
    expect(chargerCodeValidUntil(new Date('2027-01-10T08:54:59.999Z'))).toEqual(
      new Date('2027-01-10T08:55:00.000Z'),
    );
  });

  it('moves on to the next step exactly when the code changes', () => {
    expect(chargerCodeValidUntil(new Date('2027-01-10T08:55:00.000Z'))).toEqual(
      new Date('2027-01-10T09:00:00.000Z'),
    );
  });
});
