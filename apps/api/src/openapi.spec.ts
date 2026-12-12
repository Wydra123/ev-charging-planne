import {
  ClientIdSchema,
  CreateReservationRequestSchema,
  ErrorResponseSchema,
  LoginRequestSchema,
  RegisterRequestSchema,
} from '@ev/shared';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { configureApp } from './app.setup';
import { AuthController } from './auth/auth.controller';
import { AuthService } from './auth/auth.service';
import { SESSION_COOKIE_SECURE } from './auth/auth.tokens';
import { MeController } from './auth/me.controller';
import { SessionGuard } from './auth/session.guard';
import { ChargersController } from './chargers/chargers.controller';
import { ChargersService } from './chargers/chargers.service';
import { EnergyController } from './energy/energy.controller';
import { EnergyService } from './energy/energy.service';
import { HealthController } from './health/health.controller';
import { HealthService } from './health/health.service';
import { setupOpenApi } from './openapi';
import { ChargerBookingsController } from './reservations/charger-bookings.controller';
import { ReservationsController } from './reservations/reservations.controller';
import { ReservationsService } from './reservations/reservations.service';

/** JSON content: a `$ref` for objects; `type: array` with `items.$ref` for lists. */
const JsonContentSchema = z.object({
  'application/json': z.object({
    schema: z.object({
      $ref: z.string().optional(),
      type: z.string().optional(),
      items: z.object({ $ref: z.string() }).optional(),
    }),
    examples: z
      .record(z.string(), z.object({ summary: z.string(), value: z.unknown() }))
      .optional(),
  }),
});

const OperationSchema = z.object({
  parameters: z.array(z.unknown()),
  requestBody: z.object({ required: z.boolean(), content: JsonContentSchema }).optional(),
  // `content` is missing for responses without a body, e.g. 204.
  responses: z.record(z.string(), z.object({ content: JsonContentSchema.optional() })),
  security: z.array(z.record(z.string(), z.array(z.string()))).optional(),
});

/** The parts of the OpenAPI document the tests look at. */
const OpenApiDocumentSchema = z.object({
  info: z.object({ title: z.string() }),
  tags: z.array(z.object({ name: z.string(), description: z.string() })),
  paths: z.record(
    z.string(),
    z.object({
      get: OperationSchema.optional(),
      post: OperationSchema.optional(),
      delete: OperationSchema.optional(),
    }),
  ),
  components: z.object({
    schemas: z.record(z.string(), z.unknown()),
    securitySchemes: z.record(z.string(), z.unknown()).optional(),
  }),
});

describe('OpenAPI documentation', () => {
  let app: INestApplication<App>;
  let document: z.infer<typeof OpenApiDocumentSchema>;

  beforeAll(async () => {
    // The document is built from controller metadata only; the services are never called.
    const moduleRef = await Test.createTestingModule({
      controllers: [
        HealthController,
        EnergyController,
        ChargersController,
        ReservationsController,
        ChargerBookingsController,
        AuthController,
        MeController,
      ],
      providers: [
        { provide: AuthService, useValue: {} },
        { provide: SESSION_COOKIE_SECURE, useValue: true },
        SessionGuard,
        { provide: HealthService, useValue: {} },
        { provide: EnergyService, useValue: {} },
        { provide: ChargersService, useValue: {} },
        { provide: ReservationsService, useValue: {} },
      ],
    }).compile();
    app = configureApp(moduleRef.createNestApplication<INestApplication<App>>({ logger: false }));
    setupOpenApi(app);
    await app.init();

    const response = await request(app.getHttpServer()).get('/api/docs-json').expect(200);
    document = OpenApiDocumentSchema.parse(response.body);
  });

  afterAll(async () => {
    await app.close();
  });

  /** `$ref` of the JSON schema of one response. */
  const responseSchema = (
    path: string,
    status: string,
    method: 'get' | 'post' | 'delete' = 'get',
  ) => document.paths[path]?.[method]?.responses[status]?.content?.['application/json'].schema.$ref;

  it('serves Swagger UI at /api/docs', async () => {
    const response = await request(app.getHttpServer()).get('/api/docs').expect(200);

    expect(response.type).toBe('text/html');
    expect(response.text).toContain('swagger-ui');
  });

  it('documents the health, energy, chargers and reservations endpoints', () => {
    expect(document.info.title).toBe('EV Charging Planner API');
    expect(Object.keys(document.paths).sort()).toEqual([
      '/api/auth/login',
      '/api/auth/logout',
      '/api/auth/register',
      '/api/chargers',
      '/api/chargers/{id}',
      '/api/chargers/{id}/bookings',
      '/api/energy/best-window',
      '/api/energy/mix',
      '/api/health',
      '/api/health/live',
      '/api/me',
      '/api/reservations',
      '/api/reservations/{id}',
    ]);
  });

  it.each([
    ['/api/health', '200', 'HealthResponseDto_Output'],
    ['/api/health/live', '200', 'LivenessResponseDto_Output'],
    ['/api/energy/mix', '200', 'EnergyMixResponseDto_Output'],
    ['/api/energy/mix', '503', 'ErrorResponseDto_Output'],
    ['/api/energy/best-window', '200', 'BestWindowResponseDto_Output'],
    ['/api/energy/best-window', '400', 'ErrorResponseDto_Output'],
    ['/api/energy/best-window', '503', 'ErrorResponseDto_Output'],
    ['/api/chargers/{id}', '200', 'ChargerDto_Output'],
    ['/api/chargers/{id}', '400', 'ErrorResponseDto_Output'],
    ['/api/chargers/{id}', '404', 'ErrorResponseDto_Output'],
    ['/api/chargers/{id}/bookings', '400', 'ErrorResponseDto_Output'],
    ['/api/chargers/{id}/bookings', '404', 'ErrorResponseDto_Output'],
  ])('describes %s %s with the %s schema', (path, status, schema) => {
    expect(responseSchema(path, status)).toBe(`#/components/schemas/${schema}`);
    expect(document.components.schemas).toHaveProperty(schema);
  });

  it.each([
    ['201', 'ReservationDto_Output'],
    ['400', 'ErrorResponseDto_Output'],
    ['404', 'ErrorResponseDto_Output'],
    ['409', 'ErrorResponseDto_Output'],
    ['422', 'ErrorResponseDto_Output'],
  ])('describes POST /api/reservations %s with the %s schema', (status, schema) => {
    expect(responseSchema('/api/reservations', status, 'post')).toBe(
      `#/components/schemas/${schema}`,
    );
  });

  it.each([
    ['/api/auth/register', 'post', '201', 'MeDto_Output'],
    ['/api/auth/register', 'post', '400', 'ErrorResponseDto_Output'],
    ['/api/auth/register', 'post', '409', 'ErrorResponseDto_Output'],
    ['/api/auth/login', 'post', '200', 'MeDto_Output'],
    ['/api/auth/login', 'post', '401', 'ErrorResponseDto_Output'],
    ['/api/me', 'get', '200', 'MeDto_Output'],
    ['/api/me', 'get', '401', 'ErrorResponseDto_Output'],
  ] as const)('describes %s %s %s with the %s schema', (path, method, status, schema) => {
    expect(responseSchema(path, status, method)).toBe(`#/components/schemas/${schema}`);
  });

  it('describes logout as 204 without a body', () => {
    const responses = document.paths['/api/auth/logout']?.post?.responses;

    expect(Object.keys(responses ?? {})).toEqual(['204']);
    expect(responses?.['204']?.content).toBeUndefined();
  });

  it('documents the session cookie and requires it for GET /api/me', () => {
    expect(document.components.securitySchemes).toEqual({
      cookie: { type: 'apiKey', in: 'cookie', name: 'ev_session' },
    });
    expect(document.paths['/api/me']?.get?.security).toEqual([{ cookie: [] }]);
  });

  it('describes GET /api/reservations as a list for the client from X-Client-Id', () => {
    const operation = document.paths['/api/reservations']?.get;

    expect(operation?.responses['200']?.content?.['application/json'].schema).toEqual({
      type: 'array',
      items: { $ref: '#/components/schemas/ReservationDto_Output' },
    });
    expect(responseSchema('/api/reservations', '400')).toBe(
      '#/components/schemas/ErrorResponseDto_Output',
    );
    expect(operation?.parameters).toEqual([
      expect.objectContaining({ name: 'X-Client-Id', in: 'header', required: true }),
    ]);
  });

  it('describes DELETE /api/reservations/{id} with 204 and the error responses', () => {
    const operation = document.paths['/api/reservations/{id}']?.delete;

    expect(operation?.responses['204']).toBeDefined();
    expect(operation?.responses['204']?.content).toBeUndefined();
    for (const status of ['400', '404', '409']) {
      expect(responseSchema('/api/reservations/{id}', status, 'delete')).toBe(
        '#/components/schemas/ErrorResponseDto_Output',
      );
    }
    expect(operation?.parameters).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'X-Client-Id', in: 'header', required: true }),
        expect.objectContaining({
          name: 'id',
          in: 'path',
          schema: { type: 'string', format: 'uuid' },
        }),
      ]),
    );
  });

  it('describes the bookings of a charger as a list with an optional X-Client-Id', () => {
    const operation = document.paths['/api/chargers/{id}/bookings']?.get;

    expect(operation?.responses['200']?.content?.['application/json'].schema).toEqual({
      type: 'array',
      items: { $ref: '#/components/schemas/BookingDto_Output' },
    });
    expect(operation?.parameters).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'id', in: 'path', required: true }),
        expect.objectContaining({ name: 'from', in: 'query', required: true }),
        expect.objectContaining({ name: 'to', in: 'query', required: true }),
        expect.objectContaining({ name: 'X-Client-Id', in: 'header', required: false }),
      ]),
    );
    expect(operation?.parameters).toHaveLength(4);
  });

  it('documents the reservation body and the required X-Client-Id header', () => {
    const operation = document.paths['/api/reservations']?.post;

    expect(operation?.requestBody?.content['application/json'].schema.$ref).toBe(
      '#/components/schemas/CreateReservationRequestDto',
    );
    expect(operation?.parameters).toEqual([
      expect.objectContaining({ name: 'X-Client-Id', in: 'header', required: true }),
    ]);
  });

  it('describes the chargers list as an array of chargers', () => {
    expect(
      document.paths['/api/chargers']?.get?.responses['200']?.content?.['application/json'].schema,
    ).toEqual({ type: 'array', items: { $ref: '#/components/schemas/ChargerDto_Output' } });
  });

  it('documents the charger id as a required UUID path parameter', () => {
    expect(document.paths['/api/chargers/{id}']?.get?.parameters).toEqual([
      expect.objectContaining({
        name: 'id',
        in: 'path',
        required: true,
        schema: { type: 'string', format: 'uuid' },
      }),
    ]);
  });

  it('documents hours as a required whole number from 1 to 6', () => {
    expect(document.paths['/api/energy/best-window']?.get?.parameters).toEqual([
      expect.objectContaining({
        name: 'hours',
        in: 'query',
        required: true,
        schema: { type: 'integer', minimum: 1, maximum: 6 },
      }),
    ]);
  });

  describe('examples', () => {
    /** Examples of one response, by name. */
    const examplesOf = (path: string, method: 'get' | 'post' | 'delete', status: string) =>
      document.paths[path]?.[method]?.responses[status]?.content?.['application/json'].examples ??
      {};

    it.each([
      ['/api/chargers/{id}', 'get', '400', ['VALIDATION_ERROR']],
      ['/api/chargers/{id}', 'get', '404', ['NOT_FOUND']],
      ['/api/chargers/{id}/bookings', 'get', '400', ['MISSING_CLIENT_ID', 'VALIDATION_ERROR']],
      ['/api/chargers/{id}/bookings', 'get', '404', ['NOT_FOUND']],
      ['/api/reservations', 'get', '400', ['MISSING_CLIENT_ID']],
      ['/api/reservations', 'post', '400', ['MISSING_CLIENT_ID', 'VALIDATION_ERROR']],
      ['/api/reservations', 'post', '404', ['NOT_FOUND']],
      ['/api/reservations', 'post', '409', ['SLOT_TAKEN']],
      [
        '/api/reservations',
        'post',
        '422',
        [
          'INVALID_DURATION',
          'INVALID_START_ALIGNMENT',
          'RESERVATION_IN_PAST',
          'RESERVATION_TOO_FAR',
        ],
      ],
      ['/api/reservations/{id}', 'delete', '400', ['MISSING_CLIENT_ID', 'VALIDATION_ERROR']],
      ['/api/reservations/{id}', 'delete', '404', ['NOT_FOUND']],
      ['/api/reservations/{id}', 'delete', '409', ['RESERVATION_STARTED']],
      ['/api/auth/register', 'post', '400', ['VALIDATION_ERROR']],
      ['/api/auth/register', 'post', '409', ['EMAIL_TAKEN']],
      ['/api/auth/login', 'post', '401', ['INVALID_CREDENTIALS']],
      ['/api/me', 'get', '401', ['UNAUTHENTICATED']],
    ] as const)('shows %s %s %s with an example per code', (path, method, status, codes) => {
      const examples = examplesOf(path, method, status);

      expect(Object.keys(examples).sort()).toEqual(codes);
      for (const [code, example] of Object.entries(examples)) {
        const body = ErrorResponseSchema.parse(example.value);
        expect(body.error.code).toBe(code);
        expect(example.summary).toBe(body.error.message);
      }
    });

    it('shows the conflicting range in the SLOT_TAKEN example', () => {
      const example = examplesOf('/api/reservations', 'post', '409')['SLOT_TAKEN'];

      expect(ErrorResponseSchema.parse(example?.value).error.details).toEqual({
        conflict: { start: '2027-01-10T09:00:00.000Z', end: '2027-01-10T11:00:00.000Z' },
      });
    });

    it.each([
      ['/api/reservations', 'get'],
      ['/api/chargers/{id}/bookings', 'get'],
    ] as const)('fills X-Client-Id of %s with a valid client id', (path, method) => {
      const header = z
        .array(
          z.object({ name: z.string(), schema: z.object({ example: z.unknown().optional() }) }),
        )
        .parse(document.paths[path]?.[method]?.parameters)
        .find((parameter) => parameter.name === 'X-Client-Id');

      expect(ClientIdSchema.safeParse(header?.schema.example).success).toBe(true);
    });

    it('gives a reservation body example that the API accepts', () => {
      const body = z
        .object({
          examples: z.record(z.string(), z.object({ value: z.unknown() })),
        })
        .parse(document.paths['/api/reservations']?.post?.requestBody?.content['application/json']);

      for (const example of Object.values(body.examples)) {
        expect(CreateReservationRequestSchema.safeParse(example.value).success).toBe(true);
      }
    });

    it.each([
      ['/api/auth/register', RegisterRequestSchema],
      ['/api/auth/login', LoginRequestSchema],
    ] as const)('gives a %s body example that the API accepts', (path, schema) => {
      const body = z
        .object({ examples: z.record(z.string(), z.object({ value: z.unknown() })) })
        .parse(document.paths[path]?.post?.requestBody?.content['application/json']);

      expect(Object.keys(body.examples)).not.toHaveLength(0);
      for (const example of Object.values(body.examples)) {
        expect(schema.safeParse(example.value).success).toBe(true);
      }
    });

    it('describes every tag', () => {
      expect(document.tags.map((tag) => tag.name).sort()).toEqual([
        'auth',
        'chargers',
        'energy',
        'health',
        'reservations',
      ]);
    });
  });
});
