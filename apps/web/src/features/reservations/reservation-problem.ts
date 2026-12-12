import { InstantSchema } from '@ev/shared';
import { z } from 'zod';

import { ApiError, isConnectionError } from '@/lib/api/errors';

/** `details` of `409 SLOT_TAKEN`: the earliest reservation in the way, without its owner (D-135). */
const SlotTakenDetailsSchema = z.object({
  conflict: z.object({ start: InstantSchema, end: InstantSchema }),
});

/** `details` of `403 RESERVATIONS_BLOCKED`: until when after no-shows (D-198), or by an admin (D-209). */
const BlockedDetailsSchema = z.object({
  reason: z.enum(['noShows', 'admin']).optional(),
  until: InstantSchema.nullable().optional(),
});

/** Why a reservation was not made, in the terms the form explains it (D-31). */
export type ReservationProblem =
  | { kind: 'slotTaken'; conflict: { start: string; end: string } | null }
  | { kind: 'past' }
  | { kind: 'tooFar' }
  | { kind: 'invalidTerm' }
  | { kind: 'chargerGone' }
  /** New reservations are blocked after no-shows (D-198); `until` when the API says. */
  | { kind: 'blocked'; until: string | null; byAdmin: boolean }
  | { kind: 'connection' }
  | { kind: 'generic' };

/**
 * Reads a failed `POST /api/reservations` by its code. The form already offers only terms the API
 * takes, so the rule errors (422) mean the clock moved on or the page is out of date. A lost
 * connection is said here: a form's failure does not raise the connection banner (D-163).
 */
export function reservationProblem(error: unknown): ReservationProblem {
  if (isConnectionError(error)) {
    return { kind: 'connection' };
  }
  if (!(error instanceof ApiError)) {
    return { kind: 'generic' };
  }
  switch (error.code) {
    case 'SLOT_TAKEN': {
      // No details when the reservation in the way was cancelled in the meantime (D-135).
      const details = SlotTakenDetailsSchema.safeParse(error.details);
      return { kind: 'slotTaken', conflict: details.success ? details.data.conflict : null };
    }
    case 'RESERVATION_IN_PAST':
      return { kind: 'past' };
    case 'RESERVATION_TOO_FAR':
      return { kind: 'tooFar' };
    case 'INVALID_DURATION':
    case 'INVALID_START_ALIGNMENT':
    case 'VALIDATION_ERROR':
      return { kind: 'invalidTerm' };
    case 'NOT_FOUND':
      return { kind: 'chargerGone' };
    case 'RESERVATIONS_BLOCKED': {
      const details = BlockedDetailsSchema.safeParse(error.details);
      return {
        kind: 'blocked',
        until: details.data?.until ?? null,
        byAdmin: details.data?.reason === 'admin',
      };
    }
    default:
      return { kind: 'generic' };
  }
}
