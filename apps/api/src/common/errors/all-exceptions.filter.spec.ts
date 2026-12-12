import { type ErrorCode, ErrorResponseSchema } from '@ev/shared';
import { Controller, Get, type INestApplication, Param, Post, Query } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { createZodDto } from 'nestjs-zod';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { configureApp } from '../../app.setup';
import { DomainError } from './domain-error';

class TestDomainError extends DomainError {
  constructor(
    readonly code: ErrorCode,
    details?: Record<string, unknown>,
  ) {
    super(`Test error ${code}`, details);
  }
}

class TestQueryDto extends createZodDto(z.object({ hours: z.coerce.number().min(1) })) {}

@Controller('test')
class ThrowingController {
  @Get('domain/:code')
  domain(@Param('code') code: ErrorCode): never {
    throw new TestDomainError(code, { reason: 'test' });
  }

  @Get('zod')
  zod(): never {
    z.object({ hours: z.number().min(1) }).parse({ hours: 0 });
    throw new Error('unreachable');
  }

  @Get('dto')
  dto(@Query() query: TestQueryDto): number {
    return query.hours;
  }

  @Get('unexpected')
  unexpected(): never {
    throw new Error('secret connection string postgres://user:password@db');
  }

  @Post('json')
  json(): string {
    return 'ok';
  }
}

describe('AllExceptionsFilter', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [ThrowingController],
    }).compile();
    app = configureApp(moduleRef.createNestApplication<INestApplication<App>>({ logger: false }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  async function getError(path: string, expectedStatus: number) {
    const response = await request(app.getHttpServer()).get(path).expect(expectedStatus);
    return ErrorResponseSchema.parse(response.body).error;
  }

  // Expected statuses written out from the D-31 table, not taken from the mapping under test.
  it.each([
    ['VALIDATION_ERROR', 400],
    ['MISSING_CLIENT_ID', 400],
    ['UNAUTHENTICATED', 401],
    ['INVALID_CREDENTIALS', 401],
    ['FORBIDDEN', 403],
    ['EMAIL_TAKEN', 409],
    ['RESERVATION_IN_PAST', 422],
    ['INVALID_DURATION', 422],
    ['INVALID_START_ALIGNMENT', 422],
    ['RESERVATION_TOO_FAR', 422],
    ['NOT_FOUND', 404],
    ['SLOT_TAKEN', 409],
    ['RESERVATION_STARTED', 409],
    ['INSUFFICIENT_DATA', 503],
    ['UPSTREAM_UNAVAILABLE', 503],
    ['INTERNAL_ERROR', 500],
  ] as const)('maps domain error %s to HTTP %i', async (code, status) => {
    const error = await getError(`/api/test/domain/${code}`, status);

    expect(error).toEqual({ code, message: `Test error ${code}`, details: { reason: 'test' } });
  });

  it('maps a Zod validation error to 400 VALIDATION_ERROR with the issues', async () => {
    const error = await getError('/api/test/zod', 400);

    expect(error.code).toBe('VALIDATION_ERROR');
    expect(error.details).toEqual({
      issues: [{ path: 'hours', message: expect.any(String) as unknown }],
    });
  });

  it('gives an invalid DTO (ZodValidationPipe) the same 400 VALIDATION_ERROR with the issues', async () => {
    const error = await getError('/api/test/dto?hours=0', 400);

    expect(error.code).toBe('VALIDATION_ERROR');
    expect(error.details).toEqual({
      issues: [{ path: 'hours', message: expect.any(String) as unknown }],
    });
  });

  it('maps an unknown route to 404 NOT_FOUND', async () => {
    const error = await getError('/api/no-such-route', 404);

    expect(error.code).toBe('NOT_FOUND');
  });

  it('maps a malformed JSON body to 400 VALIDATION_ERROR', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/test/json')
      .set('Content-Type', 'application/json')
      .send('{"hours": ')
      .expect(400);

    expect(ErrorResponseSchema.parse(response.body).error.code).toBe('VALIDATION_ERROR');
  });

  it('hides the message and stack of an unexpected error', async () => {
    const response = await request(app.getHttpServer()).get('/api/test/unexpected').expect(500);

    expect(response.body).toEqual({
      error: { code: 'INTERNAL_ERROR', message: 'Internal server error' },
    });
    expect(response.text).not.toMatch(/secret|password|at ThrowingController/);
  });
});
