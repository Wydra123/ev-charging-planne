import { InstantSchema } from '@ev/shared';
import { z } from 'zod';

import { ApiError, isConnectionError } from '@/lib/api/errors';

const SlotTakenDetailsSchema = z.object({
  conflict: z.object({ start: InstantSchema, end: InstantSchema }),
});

const BlockedDetailsSchema = z.object({
  reason: z.enum(['noShows', 'admin']).optional(),
  until: InstantSchema.nullable().optional(),
});

export type ReservationProblem =
  | { kind: 'slotTaken'; conflict: { start: string; end: string } | null }
  | { kind: 'past' }
  | { kind: 'tooFar' }
  | { kind: 'invalidTerm' }
  | { kind: 'chargerGone' }
  | { kind: 'blocked'; until: string | null; byAdmin: boolean }
  | { kind: 'connection' }
  | { kind: 'generic' };

export function reservationProblem(error: unknown): ReservationProblem {
  if (isConnectionError(error)) {
    return { kind: 'connection' };
  }
  if (!(error instanceof ApiError)) {
    return { kind: 'generic' };
  }
  switch (error.code) {
    case 'SLOT_TAKEN': {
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
