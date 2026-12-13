import { z } from 'zod';

/**
 * Machine-readable error codes (D-31). The web app translates messages by code; HTTP statuses
 * and CLI exit codes are mapped in one place in the API and in the CLI.
 */
export const ErrorCodeSchema = z.enum([
  'VALIDATION_ERROR',
  'UNAUTHENTICATED',
  'INVALID_CREDENTIALS',
  'ACCOUNT_BLOCKED',
  'FORBIDDEN',
  'EMAIL_TAKEN',
  'RESERVATION_IN_PAST',
  'INVALID_DURATION',
  'INVALID_START_ALIGNMENT',
  'RESERVATION_TOO_FAR',
  'NOT_FOUND',
  'SLOT_TAKEN',
  'RESERVATION_STARTED',
  'RESERVATION_CANCELLED',
  'CHECK_IN_NOT_OPEN',
  'CHECK_IN_CLOSED',
  'TOO_FAR_FROM_CHARGER',
  'INVALID_CHARGER_CODE',
  'TOO_MANY_ATTEMPTS',
  'RESERVATIONS_BLOCKED',
  'NOT_A_NO_SHOW',
  'INSUFFICIENT_DATA',
  'UPSTREAM_UNAVAILABLE',
  'INTERNAL_ERROR',
]);
export type ErrorCode = z.infer<typeof ErrorCodeSchema>;
/** Code values for use in code, e.g. `ErrorCode.INSUFFICIENT_DATA`. */
export const ErrorCode = ErrorCodeSchema.enum;

/** Body of every error response: `{ "error": { "code", "message", "details?" } }`. */
export const ErrorResponseSchema = z.object({
  error: z.object({
    code: ErrorCodeSchema,
    /** English fallback text, shown by the CLI and when the web app has no translation. */
    message: z.string(),
    details: z.record(z.string(), z.unknown()).optional(),
  }),
});
export type ErrorResponse = z.infer<typeof ErrorResponseSchema>;
