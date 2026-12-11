import type { ErrorCode } from '@ev/shared';
import { HttpStatus } from '@nestjs/common';

/** HTTP status for each error code (D-31). Exhaustive: a new code does not compile until mapped. */
export const ERROR_HTTP_STATUS: Record<ErrorCode, HttpStatus> = {
  VALIDATION_ERROR: HttpStatus.BAD_REQUEST,
  MISSING_CLIENT_ID: HttpStatus.BAD_REQUEST,
  RESERVATION_IN_PAST: HttpStatus.UNPROCESSABLE_ENTITY,
  INVALID_DURATION: HttpStatus.UNPROCESSABLE_ENTITY,
  INVALID_START_ALIGNMENT: HttpStatus.UNPROCESSABLE_ENTITY,
  RESERVATION_TOO_FAR: HttpStatus.UNPROCESSABLE_ENTITY,
  NOT_FOUND: HttpStatus.NOT_FOUND,
  SLOT_TAKEN: HttpStatus.CONFLICT,
  RESERVATION_STARTED: HttpStatus.CONFLICT,
  INSUFFICIENT_DATA: HttpStatus.SERVICE_UNAVAILABLE,
  UPSTREAM_UNAVAILABLE: HttpStatus.SERVICE_UNAVAILABLE,
  INTERNAL_ERROR: HttpStatus.INTERNAL_SERVER_ERROR,
};
