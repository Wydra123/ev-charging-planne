import { afterEach, describe, expect, it, vi } from 'vitest';

import { FixedClock, SystemClock } from './clock';

describe('FixedClock', () => {
  it('returns the instant it was set to', () => {
    const clock = new FixedClock('2026-12-09T13:40:00Z');

    expect(clock.now().toISOString()).toBe('2026-12-09T13:40:00.000Z');
  });

  it('moves only when advanced or set', () => {
    const clock = new FixedClock('2026-12-09T13:40:00Z');

    clock.advance(30 * 60 * 1000);
    expect(clock.now().toISOString()).toBe('2026-12-09T14:10:00.000Z');

    clock.set('2027-03-28T00:00:00Z');
    expect(clock.now().toISOString()).toBe('2027-03-28T00:00:00.000Z');
  });

  it('is not affected by mutating a returned date', () => {
    const clock = new FixedClock('2026-12-09T13:40:00Z');

    clock.now().setUTCFullYear(2000);

    expect(clock.now().toISOString()).toBe('2026-12-09T13:40:00.000Z');
  });
});

describe('SystemClock', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns the system time', () => {
    vi.useFakeTimers({ now: new Date('2026-07-01T23:30:00Z') });

    expect(new SystemClock().now().toISOString()).toBe('2026-07-01T23:30:00.000Z');
  });
});
