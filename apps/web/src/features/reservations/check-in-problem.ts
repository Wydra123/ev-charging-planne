import { z } from 'zod';

import { ApiError, isConnectionError } from '@/lib/api/errors';

/** `details` of `422 TOO_FAR_FROM_CHARGER` (D-197). */
const TooFarDetailsSchema = z.object({ distanceM: z.number().nonnegative() });

/** `details` of `422 INVALID_CHARGER_CODE` (D-197). */
const WrongCodeDetailsSchema = z.object({ attemptsLeft: z.number().int().nonnegative() });

/** Why arrival was not confirmed, in the terms the check-in screen explains it. */
export type CheckInProblem =
  /** `distanceM` when the API says how far; the location itself is not kept (D-197). */
  | { kind: 'tooFar'; distanceM: number | null }
  | { kind: 'wrongCode'; attemptsLeft: number | null }
  /** Five wrong codes for this reservation: only the location is left (D-197). */
  | { kind: 'tooManyAttempts' }
  /** The browser refused the location, or it could not be found in time. */
  | { kind: 'locationDenied' }
  | { kind: 'locationUnavailable' }
  /** The screen thought the window open, the API did not: the device's clock is off. */
  | { kind: 'notOpen' }
  /** Out of date: closed, cancelled or gone in the meantime; the list is fetched again. */
  | { kind: 'outdated' }
  | { kind: 'connection' }
  | { kind: 'generic' };

/** Reads a failed `POST /api/reservations/:id/check-in` by its code. */
export function checkInProblem(error: unknown): CheckInProblem {
  if (isConnectionError(error)) {
    return { kind: 'connection' };
  }
  if (!(error instanceof ApiError)) {
    return { kind: 'generic' };
  }
  switch (error.code) {
    case 'TOO_FAR_FROM_CHARGER': {
      const details = TooFarDetailsSchema.safeParse(error.details);
      return { kind: 'tooFar', distanceM: details.success ? details.data.distanceM : null };
    }
    case 'INVALID_CHARGER_CODE': {
      const details = WrongCodeDetailsSchema.safeParse(error.details);
      return {
        kind: 'wrongCode',
        attemptsLeft: details.success ? details.data.attemptsLeft : null,
      };
    }
    case 'TOO_MANY_ATTEMPTS':
      return { kind: 'tooManyAttempts' };
    case 'CHECK_IN_NOT_OPEN':
      return { kind: 'notOpen' };
    case 'CHECK_IN_CLOSED':
    case 'RESERVATION_CANCELLED':
    case 'NOT_FOUND':
      return { kind: 'outdated' };
    default:
      return { kind: 'generic' };
  }
}
