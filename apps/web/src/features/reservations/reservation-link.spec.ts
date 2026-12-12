import { describe, expect, it } from 'vitest';

import { prefillFrom, reservationPath } from './reservation-link';

/** Wednesday 9 December 2026, 13:40 UK time. */
const NOW = Date.parse('2026-12-09T13:40:00Z');

function prefill(search: string) {
  return prefillFrom(new URLSearchParams(search), NOW);
}

describe('reservationPath', () => {
  it('puts the start and the hours in the address', () => {
    const path = reservationPath({ start: '2026-12-10T03:00:00Z', hours: 3 });

    expect(path).toBe('/reservations/new?start=2026-12-10T03%3A00%3A00Z&hours=3');
  });

  it('leaves out what it was not given', () => {
    expect(reservationPath({ hours: 4 })).toBe('/reservations/new?hours=4');
    expect(reservationPath({})).toBe('/reservations/new');
  });
});

describe('prefillFrom', () => {
  it('turns the start into its UK day and half-hour, with the hours', () => {
    expect(prefill('start=2026-12-10T03%3A00%3A00Z&hours=3')).toEqual({
      date: '2026-12-10',
      start: '2026-12-10T03:00:00.000Z',
      hours: 3,
      startUnavailable: false,
    });
  });

  it('reads a summer start as its BST day', () => {
    const summer = prefillFrom(
      new URLSearchParams('start=2026-06-30T23:30:00Z'),
      Date.parse('2026-06-20T12:00:00Z'),
    );

    expect(summer).toMatchObject({ date: '2026-07-01', start: '2026-06-30T23:30:00.000Z' });
  });

  it('fills nothing in from an address without parameters', () => {
    expect(prefill('')).toEqual({ date: '', start: '', hours: undefined, startUnavailable: false });
  });

  it.each(['0', '7', '2.5', 'three'])('leaves out hours of %s and keeps the start', (hours) => {
    expect(prefill(`start=2026-12-10T03:00:00Z&hours=${hours}`)).toMatchObject({
      start: '2026-12-10T03:00:00.000Z',
      hours: undefined,
    });
  });

  it('leaves out a start that is not an instant and keeps the hours', () => {
    expect(prefill('start=tomorrow&hours=2')).toEqual({
      date: '',
      start: '',
      hours: 2,
      startUnavailable: false,
    });
  });

  it('keeps the day of a start that has already begun, but not the start', () => {
    expect(prefill('start=2026-12-09T10:00:00Z&hours=3')).toEqual({
      date: '2026-12-09',
      start: '',
      hours: 3,
      startUnavailable: true,
    });
  });

  it.each([
    ['a day that has passed', '2026-12-08T10:00:00Z'],
    ['a day over 30 days ahead', '2027-01-09T10:00:00Z'],
  ])('drops the day too for %s', (_case, start) => {
    expect(prefill(`start=${start}`)).toMatchObject({
      date: '',
      start: '',
      startUnavailable: true,
    });
  });

  it('drops a start off the half-hour', () => {
    expect(prefill('start=2026-12-10T03:10:00Z')).toMatchObject({
      date: '2026-12-10',
      start: '',
      startUnavailable: true,
    });
  });
});
