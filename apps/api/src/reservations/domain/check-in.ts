import { CHECK_IN_MAX_DISTANCE_M, CHECK_IN_WINDOW_MIN, distanceKm, type LatLng } from '@ev/shared';

import { CheckInClosedError, CheckInNotOpenError, TooFarFromChargerError } from './check-in.errors';

const MINUTE_MS = 60 * 1000;

export function checkInWindow(start: Date): { opensAt: Date; closesAt: Date } {
  return {
    opensAt: new Date(start.getTime() - CHECK_IN_WINDOW_MIN * MINUTE_MS),
    closesAt: new Date(start.getTime() + CHECK_IN_WINDOW_MIN * MINUTE_MS),
  };
}

export function assertCheckInOpen(start: Date, now: Date): void {
  const { opensAt, closesAt } = checkInWindow(start);
  if (now < opensAt) {
    throw new CheckInNotOpenError(opensAt);
  }
  if (now > closesAt) {
    throw new CheckInClosedError(closesAt);
  }
}

export function assertNearCharger(position: LatLng, charger: LatLng): number {
  const distanceM = Math.round(distanceKm(position, charger) * 1000);
  if (distanceM > CHECK_IN_MAX_DISTANCE_M) {
    throw new TooFarFromChargerError(distanceM);
  }
  return distanceM;
}
