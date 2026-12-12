import { describe, expect, it } from 'vitest';

import { remindAt } from './remind-at';

const NOW = new Date('2026-12-10T10:00:00.000Z');

describe('remindAt', () => {
  it('reminds the given minutes before the start', () => {
    expect(remindAt(new Date('2026-12-11T07:00:00.000Z'), 60, NOW)).toEqual(
      new Date('2026-12-11T06:00:00.000Z'),
    );
    expect(remindAt(new Date('2026-12-12T07:00:00.000Z'), 1440, NOW)).toEqual(
      new Date('2026-12-11T07:00:00.000Z'),
    );
  });

  it('gives no reminder when its time has already come', () => {
    expect(remindAt(new Date('2026-12-10T10:30:00.000Z'), 60, NOW)).toBeNull();
    expect(remindAt(new Date('2026-12-10T11:00:00.000Z'), 60, NOW)).toBeNull();
  });

  it('reminds a minute from now', () => {
    expect(remindAt(new Date('2026-12-10T11:01:00.000Z'), 60, NOW)).toEqual(
      new Date('2026-12-10T10:01:00.000Z'),
    );
  });
});
