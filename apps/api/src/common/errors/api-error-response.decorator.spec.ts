import { ErrorCode } from '@ev/shared';
import { HttpStatus } from '@nestjs/common';
import { describe, expect, it } from 'vitest';

import { ApiErrorResponse } from './api-error-response.decorator';
import { DomainError } from './domain-error';

/** Any error with a fixed status will do; this one answers 401. */
class SignInFirstError extends DomainError {
  readonly code = ErrorCode.UNAUTHENTICATED;

  constructor() {
    super('Sign in to continue.');
  }
}

describe('ApiErrorResponse', () => {
  it('accepts examples that answer with the documented status', () => {
    expect(() =>
      ApiErrorResponse(HttpStatus.UNAUTHORIZED, 'Not signed in.', new SignInFirstError()),
    ).not.toThrow();
  });

  it('refuses an example that answers with another status', () => {
    expect(() =>
      ApiErrorResponse(HttpStatus.NOT_FOUND, 'Not signed in.', new SignInFirstError()),
    ).toThrow('Example UNAUTHENTICATED answers 401, not 404');
  });

  it('refuses two examples with the same code', () => {
    expect(() =>
      ApiErrorResponse(
        HttpStatus.UNAUTHORIZED,
        'Not signed in.',
        new SignInFirstError(),
        new SignInFirstError(),
      ),
    ).toThrow('Two examples for UNAUTHENTICATED');
  });

  it('refuses a missing example, which would render as a 500', () => {
    expect(() => ApiErrorResponse(HttpStatus.BAD_REQUEST, 'Validation.', undefined)).toThrow(
      'Example INTERNAL_ERROR answers 500, not 400',
    );
  });
});
