import { HttpStatus } from '@nestjs/common';
import { describe, expect, it } from 'vitest';

import { MissingClientIdError } from '../client-id/missing-client-id.error';
import { ApiErrorResponse } from './api-error-response.decorator';

describe('ApiErrorResponse', () => {
  it('accepts examples that answer with the documented status', () => {
    expect(() =>
      ApiErrorResponse(HttpStatus.BAD_REQUEST, 'No client id.', new MissingClientIdError()),
    ).not.toThrow();
  });

  it('refuses an example that answers with another status', () => {
    expect(() =>
      ApiErrorResponse(HttpStatus.NOT_FOUND, 'No client id.', new MissingClientIdError()),
    ).toThrow('Example MISSING_CLIENT_ID answers 400, not 404');
  });

  it('refuses two examples with the same code', () => {
    expect(() =>
      ApiErrorResponse(
        HttpStatus.BAD_REQUEST,
        'No client id.',
        new MissingClientIdError(),
        new MissingClientIdError(),
      ),
    ).toThrow('Two examples for MISSING_CLIENT_ID');
  });

  it('refuses a missing example, which would render as a 500', () => {
    expect(() => ApiErrorResponse(HttpStatus.BAD_REQUEST, 'Validation.', undefined)).toThrow(
      'Example INTERNAL_ERROR answers 500, not 400',
    );
  });
});
