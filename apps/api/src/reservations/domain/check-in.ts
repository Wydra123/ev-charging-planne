import { CHECK_IN_MAX_DISTANCE_M, CHECK_IN_WINDOW_MIN, distanceKm, type LatLng } from '@ev/shared';

import { CheckInClosedError, CheckInNotOpenError, TooFarFromChargerError } from './check-in.errors';

const MINUTE_MS = 60 * 1000;

/** When arrival can be confirmed: from 15 minutes before the start to 15 after it, both included. */
export function checkInWindow(start: Date): { opensAt: Date; closesAt: Date } {
  return {
    opensAt: new Date(start.getTime() - CHECK_IN_WINDOW_MIN * MINUTE_MS),
    closesAt: new Date(start.getTime() + CHECK_IN_WINDOW_MIN * MINUTE_MS),
  };
}

/**
 * Checks that arrival can be confirmed at `now` for a reservation starting at `start` (D-149).
 *
 * @throws CheckInNotOpenError before the window, CheckInClosedError after it.
 */
export function assertCheckInOpen(start: Date, now: Date): void {
  const { opensAt, closesAt } = checkInWindow(start);
  if (now < opensAt) {
    throw new CheckInNotOpenError(opensAt);
  }
  if (now > closesAt) {
    throw new CheckInClosedError(closesAt);
  }
}

/**
 * Checks that the client is at the charger: within 150 m (D-149). The location is only compared,
 * never stored.
 *
 * @returns the distance in whole metres.
 * @throws TooFarFromChargerError when further.
 */
export function assertNearCharger(position: LatLng, charger: LatLng): number {
  const distanceM = Math.round(distanceKm(position, charger) * 1000);
  if (distanceM > CHECK_IN_MAX_DISTANCE_M) {
    throw new TooFarFromChargerError(distanceM);
  }
  return distanceM;
}
