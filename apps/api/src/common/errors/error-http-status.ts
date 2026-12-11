import type { ErrorCode } from '@ev/shared';
import { HttpStatus } from '@nestjs/common';

/** HTTP status for each error code (D-31). Exhaustive: a new code does not compile until mapped. */
export const ERROR_HTTP_STATUS: Record<ErrorCode, HttpStatus> = {
  VALIDATION_ERROR: HttpStatus.BAD_REQUEST,
  NOT_FOUND: HttpStatus.NOT_FOUND,
  INSUFFICIENT_DATA: HttpStatus.SERVICE_UNAVAILABLE,
  UPSTREAM_UNAVAILABLE: HttpStatus.SERVICE_UNAVAILABLE,
  INTERNAL_ERROR: HttpStatus.INTERNAL_SERVER_ERROR,
};
