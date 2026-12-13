import { describe, expect, it } from 'vitest';

import { ErrorCode, ErrorCodeSchema, ErrorResponseSchema } from './errors';

describe('ErrorCodeSchema', () => {
  it('has exactly the codes of the D-31 table', () => {
    expect([...ErrorCodeSchema.options].sort()).toEqual(
      [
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
      ].sort(),
    );
  });
});

describe('ErrorResponseSchema', () => {
  it('accepts an error with details', () => {
    const body = {
      error: {
        code: ErrorCode.VALIDATION_ERROR,
        message: 'hours must be between 1 and 6',
        details: { field: 'hours' },
      },
    };

    expect(ErrorResponseSchema.parse(body)).toEqual(body);
  });

  it('accepts an error without details', () => {
    const body = { error: { code: ErrorCode.INSUFFICIENT_DATA, message: 'No window fits' } };

    expect(ErrorResponseSchema.parse(body)).toEqual(body);
  });

  it('rejects an unknown error code', () => {
    const body = { error: { code: 'TEAPOT', message: 'I am a teapot' } };

    expect(ErrorResponseSchema.safeParse(body).success).toBe(false);
  });
});
