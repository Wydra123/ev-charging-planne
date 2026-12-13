import { z } from 'zod';

import { ApiError, isConnectionError } from '@/lib/api/errors';

const TooFarDetailsSchema = z.object({ distanceM: z.number().nonnegative() });

const WrongCodeDetailsSchema = z.object({ attemptsLeft: z.number().int().nonnegative() });

export type CheckInProblem =
  | { kind: 'tooFar'; distanceM: number | null }
  | { kind: 'wrongCode'; attemptsLeft: number | null }
  | { kind: 'tooManyAttempts' }
  | { kind: 'locationDenied' }
  | { kind: 'locationUnavailable' }
  | { kind: 'notOpen' }
  | { kind: 'outdated' }
  | { kind: 'connection' }
  | { kind: 'generic' };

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
