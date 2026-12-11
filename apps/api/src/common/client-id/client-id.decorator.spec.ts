import { ErrorResponseSchema } from '@ev/shared';
import { Controller, Get, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { configureApp } from '../../app.setup';
import { ClientId, OptionalClientId } from './client-id.decorator';

const CLIENT_ID = '3c9f2d1a-7b4e-4c8a-9e6f-1a2b3c4d5e6f';

@Controller('whoami')
class WhoAmIController {
  @Get()
  whoAmI(@ClientId() clientId: string): { clientId: string } {
    return { clientId };
  }

  @Get('maybe')
  maybe(@OptionalClientId() clientId: string | undefined): { clientId: string | null } {
    return { clientId: clientId ?? null };
  }
}

describe('@ClientId()', () => {
  let app: INestApplication<App>;
  const whoAmI = () => request(app.getHttpServer()).get('/api/whoami');

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [WhoAmIController],
    }).compile();
    app = configureApp(moduleRef.createNestApplication<INestApplication<App>>({ logger: false }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('passes the X-Client-Id header to the handler', async () => {
    await whoAmI().set('X-Client-Id', CLIENT_ID).expect(200, { clientId: CLIENT_ID });
  });

  it('reads the header regardless of the name case', async () => {
    await whoAmI().set('x-client-id', CLIENT_ID).expect(200, { clientId: CLIENT_ID });
  });

  it('lower-cases an upper-case id', async () => {
    await whoAmI().set('X-Client-Id', CLIENT_ID.toUpperCase()).expect(200, { clientId: CLIENT_ID });
  });

  it('rejects a request without the header with 400 MISSING_CLIENT_ID', async () => {
    const response = await whoAmI().expect(400);

    expect(ErrorResponseSchema.parse(response.body)).toEqual({
      error: { code: 'MISSING_CLIENT_ID', message: 'The X-Client-Id header must be a UUID v4.' },
    });
  });

  it.each([
    ['empty', ''],
    ['not a UUID', 'abc'],
    ['a UUID v1', '6ba7b810-9dad-11d1-80b4-00c04fd430c8'],
    ['a UUID v7', '0190a6e0-7b4e-7c8a-9e6f-1a2b3c4d5e6f'],
    ['two ids', `${CLIENT_ID}, ${CLIENT_ID}`],
  ])('rejects a header that is %s with 400 MISSING_CLIENT_ID', async (_case, value) => {
    const response = await whoAmI().set('X-Client-Id', value).expect(400);

    expect(ErrorResponseSchema.parse(response.body).error.code).toBe('MISSING_CLIENT_ID');
  });

  describe('@OptionalClientId()', () => {
    const maybe = () => request(app.getHttpServer()).get('/api/whoami/maybe');

    it('gives undefined when the header is absent', async () => {
      await maybe().expect(200, { clientId: null });
    });

    it('passes a valid id, lower-cased', async () => {
      await maybe()
        .set('X-Client-Id', CLIENT_ID.toUpperCase())
        .expect(200, { clientId: CLIENT_ID });
    });

    it('still rejects a header that is not a UUID v4 with 400 MISSING_CLIENT_ID', async () => {
      const response = await maybe().set('X-Client-Id', 'abc').expect(400);

      expect(ErrorResponseSchema.parse(response.body).error.code).toBe('MISSING_CLIENT_ID');
    });
  });
});
