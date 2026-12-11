import { describe, expect, it } from 'vitest';

import { ErrorCode, ErrorResponseSchema } from './errors';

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
