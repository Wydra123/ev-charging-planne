import { describe, expect, it } from 'vitest';

import { checkInProgress, checkInPrompt, checkInStage, checkInWindow } from './check-in';

/** 19:00 UK time on 9 December (GMT): the design's reservation, 19:00–21:00. */
const EVENING = {
  start: '2026-12-09T19:00:00Z',
  status: 'ACTIVE' as const,
  checkedInAt: null,
};

const at = (time: string) => Date.parse(`2026-12-09T${time}Z`);

describe('checkInWindow', () => {
  it('runs from 15 minutes before the start to 15 minutes after it', () => {
    expect(checkInWindow(EVENING.start)).toEqual({
      opensAt: at('18:45:00'),
      closesAt: at('19:15:00'),
    });
  });
});

describe('checkInStage', () => {
  it('is early before the window opens', () => {
    expect(checkInStage(EVENING, at('18:44:59'))).toEqual({ kind: 'early' });
  });

  it('is open from the first to the last minute of the window, both included', () => {
    expect(checkInStage(EVENING, at('18:45:00'))).toEqual({ kind: 'open', minutesLeft: 30 });
    expect(checkInStage(EVENING, at('19:15:00'))).toEqual({ kind: 'open', minutesLeft: 0 });
  });

  it('counts the minutes left up, as the design does at 18:52', () => {
    expect(checkInStage(EVENING, at('18:52:00'))).toEqual({ kind: 'open', minutesLeft: 23 });
    expect(checkInStage(EVENING, at('18:52:30'))).toEqual({ kind: 'open', minutesLeft: 23 });
  });

  it('is closed after the window, until the reservation is marked as a no-show', () => {
    expect(checkInStage(EVENING, at('19:15:01'))).toEqual({ kind: 'closed' });
    expect(checkInStage({ ...EVENING, status: 'NO_SHOW' }, at('19:15:01'))).toEqual({
      kind: 'noShow',
    });
  });

  it('is done once arrival is confirmed, whatever the time', () => {
    const checkedIn = { ...EVENING, checkedInAt: '2026-12-09T18:52:00.000Z' };

    expect(checkInStage(checkedIn, at('20:00:00'))).toEqual({
      kind: 'done',
      at: '2026-12-09T18:52:00.000Z',
    });
  });

  it('is cancelled for a cancelled reservation', () => {
    expect(checkInStage({ ...EVENING, status: 'CANCELLED' }, at('18:50:00'))).toEqual({
      kind: 'cancelled',
    });
  });
});

describe('checkInProgress', () => {
  it('is the share of the window gone by, as the design’s bar', () => {
    expect(checkInProgress(EVENING.start, at('18:52:00'))).toBeCloseTo(0.2333, 4);
  });

  it('stays between 0 and 1 outside the window', () => {
    expect(checkInProgress(EVENING.start, at('13:40:00'))).toBe(0);
    expect(checkInProgress(EVENING.start, at('20:00:00'))).toBe(1);
  });
});

describe('checkInPrompt', () => {
  it('offers it from the morning of the reservation’s UK day, with the time it opens', () => {
    expect(checkInPrompt(EVENING, at('00:00:00'))).toEqual({
      open: false,
      opensAt: at('18:45:00'),
    });
    expect(checkInPrompt(EVENING, at('18:45:00'))).toEqual({
      open: true,
      opensAt: at('18:45:00'),
    });
  });

  it('does not offer it the day before', () => {
    expect(checkInPrompt(EVENING, Date.parse('2026-12-08T23:59:59Z'))).toBeNull();
  });

  it('offers it for a reservation just after midnight once its window opens', () => {
    const night = { ...EVENING, start: '2026-12-10T00:05:00Z' };

    expect(checkInPrompt(night, at('23:49:59'))).toBeNull();
    expect(checkInPrompt(night, at('23:50:00'))).toEqual({
      open: true,
      opensAt: at('23:50:00'),
    });
  });

  it('does not offer it once done, closed, missed or cancelled', () => {
    expect(
      checkInPrompt({ ...EVENING, checkedInAt: '2026-12-09T18:52:00.000Z' }, at('18:55:00')),
    ).toBeNull();
    expect(checkInPrompt(EVENING, at('19:15:01'))).toBeNull();
    expect(checkInPrompt({ ...EVENING, status: 'NO_SHOW' }, at('19:20:00'))).toBeNull();
    expect(checkInPrompt({ ...EVENING, status: 'CANCELLED' }, at('18:50:00'))).toBeNull();
  });
});
