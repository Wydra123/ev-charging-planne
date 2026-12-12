import { ErrorCode } from '@ev/shared';
import { describe, expect, it } from 'vitest';

import { FixedClock } from '../../common/clock';
import { assertCheckInOpen, assertNearCharger, checkInWindow } from './check-in';
import { CheckInClosedError, CheckInNotOpenError, TooFarFromChargerError } from './check-in.errors';

const START = new Date('2027-01-10T19:00:00.000Z');

// A point in London; 0.001° of latitude is about 111 m.
const CHARGER = { lat: 51.5308, lng: -0.1238 };

describe('checkInWindow', () => {
  it('opens 15 minutes before the start and closes 15 after it', () => {
    expect(checkInWindow(START)).toEqual({
      opensAt: new Date('2027-01-10T18:45:00.000Z'),
      closesAt: new Date('2027-01-10T19:15:00.000Z'),
    });
  });
});

describe('assertCheckInOpen', () => {
  it.each(['2027-01-10T18:45:00.000Z', '2027-01-10T19:00:00.000Z', '2027-01-10T19:15:00.000Z'])(
    'lets arrival be confirmed at %s',
    (now) => {
      expect(() => assertCheckInOpen(START, new FixedClock(now).now())).not.toThrow();
    },
  );

  it('refuses too early, saying from when', () => {
    const attempt = () => assertCheckInOpen(START, new Date('2027-01-10T18:44:59.999Z'));

    expect(attempt).toThrow(CheckInNotOpenError);
    expect(attempt).toThrow(
      expect.objectContaining({
        code: ErrorCode.CHECK_IN_NOT_OPEN,
        details: { opensAt: '2027-01-10T18:45:00.000Z' },
      }),
    );
  });

  it('refuses too late, saying until when it was open', () => {
    const attempt = () => assertCheckInOpen(START, new Date('2027-01-10T19:15:00.001Z'));

    expect(attempt).toThrow(CheckInClosedError);
    expect(attempt).toThrow(
      expect.objectContaining({ details: { closedAt: '2027-01-10T19:15:00.000Z' } }),
    );
  });
});

describe('assertNearCharger', () => {
  it('accepts a location within 150 m and gives the distance', () => {
    expect(assertNearCharger({ lat: 51.5318, lng: -0.1238 }, CHARGER)).toBe(111);
    expect(assertNearCharger(CHARGER, CHARGER)).toBe(0);
  });

  it('refuses a location further away, with the distance', () => {
    const attempt = () => assertNearCharger({ lat: 51.5328, lng: -0.1238 }, CHARGER);

    expect(attempt).toThrow(TooFarFromChargerError);
    expect(attempt).toThrow(
      expect.objectContaining({ details: { distanceM: 222, maxDistanceM: 150 } }),
    );
  });
});
