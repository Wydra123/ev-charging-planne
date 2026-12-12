import {
  CheckInRequestSchema,
  CreateReservationRequestSchema,
  ErrorResponseSchema,
  LoginRequestSchema,
  RegisterRequestSchema,
  UpdateMeRequestSchema,
} from '@ev/shared';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { AdminReservationsController } from './admin/admin-reservations.controller';
import { AdminReservationsService } from './admin/admin-reservations.service';
import { AdminUsersController } from './admin/admin-users.controller';
import { AdminUsersService } from './admin/admin-users.service';
import { AdminController } from './admin/admin.controller';
import { AdminService } from './admin/admin.service';
import { configureApp } from './app.setup';
import { AdminGuard } from './auth/admin.guard';
import { AuthController } from './auth/auth.controller';
import { AuthService } from './auth/auth.service';
import { SESSION_COOKIE_SECURE } from './auth/auth.tokens';
import { MeController } from './auth/me.controller';
import { OptionalSessionGuard, SessionGuard } from './auth/session.guard';
import { ChargersController } from './chargers/chargers.controller';
import { ChargersService } from './chargers/chargers.service';
import { EnergyController } from './energy/energy.controller';
import { EnergyService } from './energy/energy.service';
import { HealthController } from './health/health.controller';
import { HealthService } from './health/health.service';
import { setupOpenApi } from './openapi';
import { NotificationsController } from './reminders/notifications.controller';
import { RemindersService } from './reminders/reminders.service';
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
      patch: OperationSchema.optional(),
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
        NotificationsController,
        AdminController,
        AdminReservationsController,
        AdminUsersController,
      ],
      providers: [
        { provide: AuthService, useValue: {} },
        { provide: SESSION_COOKIE_SECURE, useValue: true },
        SessionGuard,
        OptionalSessionGuard,
        { provide: HealthService, useValue: {} },
        { provide: EnergyService, useValue: {} },
        { provide: ChargersService, useValue: {} },
        { provide: ReservationsService, useValue: {} },
        { provide: RemindersService, useValue: {} },
        AdminGuard,
        { provide: AdminService, useValue: {} },
        { provide: AdminReservationsService, useValue: {} },
        { provide: AdminUsersService, useValue: {} },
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
    method: 'get' | 'post' | 'patch' | 'delete' = 'get',
  ) => document.paths[path]?.[method]?.responses[status]?.content?.['application/json'].schema.$ref;

  it('serves Swagger UI at /api/docs', async () => {
    const response = await request(app.getHttpServer()).get('/api/docs').expect(200);

    expect(response.type).toBe('text/html');
    expect(response.text).toContain('swagger-ui');
  });

  it('documents the health, energy, chargers and reservations endpoints', () => {
    expect(document.info.title).toBe('EV Charging Planner API');
    expect(Object.keys(document.paths).sort()).toEqual([
      '/api/admin/activity',
      '/api/admin/overview',
      '/api/admin/reservations',
      '/api/admin/reservations/{id}/attended',
      '/api/admin/reservations/{id}/cancel',
      '/api/admin/users',
      '/api/admin/users/{id}/block',
      '/api/admin/users/{id}/email',
      '/api/admin/users/{id}/unblock',
      '/api/auth/demo',
      '/api/auth/login',
      '/api/auth/logout',
      '/api/auth/register',
      '/api/chargers',
      '/api/chargers/{id}',
      '/api/chargers/{id}/best-window',
      '/api/chargers/{id}/bookings',
      '/api/chargers/{id}/screen',
      '/api/energy/best-window',
      '/api/energy/mix',
      '/api/energy/slots',
      '/api/health',
      '/api/health/live',
      '/api/me',
      '/api/me/notifications',
      '/api/reservations',
      '/api/reservations/{id}',
      '/api/reservations/{id}/check-in',
      '/api/reservations/{id}/reminder',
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
    ['/api/energy/slots', '200', 'EnergySlotsResponseDto_Output'],
    ['/api/energy/slots', '503', 'ErrorResponseDto_Output'],
    ['/api/chargers/{id}', '200', 'ChargerDto_Output'],
    ['/api/chargers/{id}', '400', 'ErrorResponseDto_Output'],
    ['/api/chargers/{id}', '404', 'ErrorResponseDto_Output'],
    ['/api/chargers/{id}/bookings', '400', 'ErrorResponseDto_Output'],
    ['/api/chargers/{id}/screen', '200', 'ChargerScreenDto_Output'],
    ['/api/chargers/{id}/screen', '400', 'ErrorResponseDto_Output'],
    ['/api/chargers/{id}/screen', '404', 'ErrorResponseDto_Output'],
    ['/api/chargers/{id}/bookings', '404', 'ErrorResponseDto_Output'],
    ['/api/chargers/{id}/best-window', '200', 'BestWindowResponseDto_Output'],
    ['/api/chargers/{id}/best-window', '400', 'ErrorResponseDto_Output'],
    ['/api/chargers/{id}/best-window', '404', 'ErrorResponseDto_Output'],
    ['/api/chargers/{id}/best-window', '503', 'ErrorResponseDto_Output'],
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
    ['/api/me', 'patch', '200', 'MeDto_Output'],
    ['/api/me', 'patch', '400', 'ErrorResponseDto_Output'],
    ['/api/me', 'patch', '401', 'ErrorResponseDto_Output'],
    ['/api/me', 'patch', '403', 'ErrorResponseDto_Output'],
    ['/api/auth/demo', 'post', '200', 'MeDto_Output'],
    ['/api/auth/demo', 'post', '404', 'ErrorResponseDto_Output'],
    ['/api/me/notifications', 'patch', '200', 'MeDto_Output'],
    ['/api/me/notifications', 'patch', '400', 'ErrorResponseDto_Output'],
    ['/api/me/notifications', 'patch', '401', 'ErrorResponseDto_Output'],
    ['/api/reservations/{id}/reminder', 'patch', '200', 'ReservationDto_Output'],
    ['/api/reservations/{id}/reminder', 'patch', '400', 'ErrorResponseDto_Output'],
    ['/api/reservations/{id}/reminder', 'patch', '401', 'ErrorResponseDto_Output'],
    ['/api/reservations/{id}/reminder', 'patch', '404', 'ErrorResponseDto_Output'],
    ['/api/reservations/{id}/reminder', 'patch', '409', 'ErrorResponseDto_Output'],
    ['/api/reservations/{id}/check-in', 'post', '200', 'ReservationDto_Output'],
    ['/api/reservations/{id}/check-in', 'post', '400', 'ErrorResponseDto_Output'],
    ['/api/reservations/{id}/check-in', 'post', '404', 'ErrorResponseDto_Output'],
    ['/api/reservations/{id}/check-in', 'post', '409', 'ErrorResponseDto_Output'],
    ['/api/reservations/{id}/check-in', 'post', '422', 'ErrorResponseDto_Output'],
    ['/api/reservations/{id}/check-in', 'post', '429', 'ErrorResponseDto_Output'],
    ['/api/admin/overview', 'get', '200', 'AdminOverviewDto_Output'],
    ['/api/admin/overview', 'get', '401', 'ErrorResponseDto_Output'],
    ['/api/admin/overview', 'get', '403', 'ErrorResponseDto_Output'],
    ['/api/admin/activity', 'get', '200', 'ActivityListDto_Output'],
    ['/api/admin/activity', 'get', '400', 'ErrorResponseDto_Output'],
    ['/api/admin/activity', 'get', '403', 'ErrorResponseDto_Output'],
    ['/api/admin/reservations', 'get', '403', 'ErrorResponseDto_Output'],
    ['/api/admin/reservations/{id}/attended', 'post', '200', 'AdminReservationDto_Output'],
    ['/api/admin/reservations/{id}/attended', 'post', '400', 'ErrorResponseDto_Output'],
    ['/api/admin/reservations/{id}/attended', 'post', '404', 'ErrorResponseDto_Output'],
    ['/api/admin/reservations/{id}/attended', 'post', '409', 'ErrorResponseDto_Output'],
    ['/api/admin/reservations/{id}/cancel', 'post', '200', 'AdminCancelResultDto_Output'],
    ['/api/admin/reservations/{id}/cancel', 'post', '404', 'ErrorResponseDto_Output'],
    ['/api/admin/reservations/{id}/cancel', 'post', '409', 'ErrorResponseDto_Output'],
    ['/api/admin/users/{id}/block', 'post', '200', 'AdminUserDto_Output'],
    ['/api/admin/users/{id}/block', 'post', '400', 'ErrorResponseDto_Output'],
    ['/api/admin/users/{id}/block', 'post', '403', 'ErrorResponseDto_Output'],
    ['/api/admin/users/{id}/block', 'post', '404', 'ErrorResponseDto_Output'],
    ['/api/admin/users/{id}/unblock', 'post', '200', 'AdminUserDto_Output'],
    ['/api/admin/users/{id}/unblock', 'post', '404', 'ErrorResponseDto_Output'],
    ['/api/admin/users/{id}/email', 'post', '400', 'ErrorResponseDto_Output'],
    ['/api/admin/users/{id}/email', 'post', '404', 'ErrorResponseDto_Output'],
    ['/api/admin/users/{id}/email', 'post', '503', 'ErrorResponseDto_Output'],
  ] as const)('describes %s %s %s with the %s schema', (path, method, status, schema) => {
    expect(responseSchema(path, status, method)).toBe(`#/components/schemas/${schema}`);
  });

  it('describes logout as 204 without a body', () => {
    const responses = document.paths['/api/auth/logout']?.post?.responses;

    expect(Object.keys(responses ?? {})).toEqual(['204']);
    expect(responses?.['204']?.content).toBeUndefined();
  });

  it('documents the session cookie and requires it for GET and PATCH /api/me', () => {
    expect(document.components.securitySchemes).toEqual({
      cookie: { type: 'apiKey', in: 'cookie', name: 'ev_session' },
    });
    expect(document.paths['/api/me']?.get?.security).toEqual([{ cookie: [] }]);
    expect(document.paths['/api/me']?.patch?.security).toEqual([{ cookie: [] }]);
  });

  it('documents the body of PATCH /api/me', () => {
    const body = document.paths['/api/me']?.patch?.requestBody;

    expect(body?.content['application/json'].schema.$ref).toBe(
      '#/components/schemas/UpdateMeRequestDto',
    );
  });

  it.each([
    ['/api/me/notifications', 'UpdateNotificationsRequestDto'],
    ['/api/reservations/{id}/reminder', 'UpdateReminderRequestDto'],
  ])('documents the body of PATCH %s and requires the session cookie', (path, schema) => {
    const operation = document.paths[path]?.patch;

    expect(operation?.requestBody?.content['application/json'].schema.$ref).toBe(
      `#/components/schemas/${schema}`,
    );
    expect(operation?.security).toEqual([{ cookie: [] }]);
  });

  it.each([
    ['/api/reservations', 'get'],
    ['/api/reservations', 'post'],
    ['/api/reservations/{id}', 'delete'],
  ] as const)('requires the session cookie for %s %s, answering 401 without it', (path, method) => {
    const operation = document.paths[path]?.[method];

    expect(operation?.security).toEqual([{ cookie: [] }]);
    expect(responseSchema(path, '401', method)).toBe(
      '#/components/schemas/ErrorResponseDto_Output',
    );
  });

  it('describes GET /api/reservations as a list for the signed-in user', () => {
    const operation = document.paths['/api/reservations']?.get;

    expect(operation?.responses['200']?.content?.['application/json'].schema).toEqual({
      type: 'array',
      items: { $ref: '#/components/schemas/ReservationDto_Output' },
    });
    expect(operation?.parameters).toEqual([]);
  });

  it.each([
    ['/api/admin/reservations', 'AdminReservationDto_Output'],
    ['/api/admin/users', 'AdminUserDto_Output'],
  ])('describes GET %s as a list of %s', (path, schema) => {
    const operation = document.paths[path]?.get;

    expect(operation?.responses['200']?.content?.['application/json'].schema).toEqual({
      type: 'array',
      items: { $ref: `#/components/schemas/${schema}` },
    });
    expect(Object.keys(operation?.responses ?? {}).sort()).toEqual(['200', '401', '403']);
  });

  it('describes DELETE /api/reservations/{id} with 204 and the error responses', () => {
    const operation = document.paths['/api/reservations/{id}']?.delete;

    expect(operation?.responses['204']).toBeDefined();
    expect(operation?.responses['204']?.content).toBeUndefined();
    for (const status of ['400', '401', '404', '409']) {
      expect(responseSchema('/api/reservations/{id}', status, 'delete')).toBe(
        '#/components/schemas/ErrorResponseDto_Output',
      );
    }
    expect(operation?.parameters).toEqual([
      expect.objectContaining({
        name: 'id',
        in: 'path',
        schema: { type: 'string', format: 'uuid' },
      }),
    ]);
  });

  it('describes the bookings of a charger as a list with an optional session cookie', () => {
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
      ]),
    );
    expect(operation?.parameters).toHaveLength(3);
    // `{}` first: the cookie is optional, so the page stays public (D-154).
    expect(operation?.security).toEqual([{}, { cookie: [] }]);
    expect(operation?.responses['401']).toBeUndefined();
  });

  it('documents the reservation body', () => {
    const operation = document.paths['/api/reservations']?.post;

    expect(operation?.requestBody?.content['application/json'].schema.$ref).toBe(
      '#/components/schemas/CreateReservationRequestDto',
    );
    expect(operation?.parameters).toEqual([]);
  });

  it('describes the chargers list as an array of chargers, with a distance after `near`', () => {
    const operation = document.paths['/api/chargers']?.get;

    expect(operation?.responses['200']?.content?.['application/json'].schema).toEqual({
      type: 'array',
      items: { $ref: '#/components/schemas/ChargerListItemDto_Output' },
    });
    expect(operation?.parameters).toEqual([
      expect.objectContaining({ name: 'near', in: 'query', required: false }),
    ]);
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
    const examplesOf = (
      path: string,
      method: 'get' | 'post' | 'patch' | 'delete',
      status: string,
    ) =>
      document.paths[path]?.[method]?.responses[status]?.content?.['application/json'].examples ??
      {};

    it.each([
      ['/api/chargers', 'get', '400', ['VALIDATION_ERROR']],
      ['/api/chargers/{id}', 'get', '400', ['VALIDATION_ERROR']],
      ['/api/chargers/{id}', 'get', '404', ['NOT_FOUND']],
      ['/api/chargers/{id}/bookings', 'get', '400', ['VALIDATION_ERROR']],
      ['/api/chargers/{id}/bookings', 'get', '404', ['NOT_FOUND']],
      ['/api/chargers/{id}/best-window', 'get', '400', ['VALIDATION_ERROR']],
      ['/api/chargers/{id}/best-window', 'get', '404', ['NOT_FOUND']],
      [
        '/api/chargers/{id}/best-window',
        'get',
        '503',
        ['INSUFFICIENT_DATA', 'UPSTREAM_UNAVAILABLE'],
      ],
      ['/api/reservations', 'get', '401', ['UNAUTHENTICATED']],
      ['/api/reservations', 'post', '400', ['VALIDATION_ERROR']],
      ['/api/reservations', 'post', '401', ['UNAUTHENTICATED']],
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
      ['/api/reservations/{id}', 'delete', '400', ['VALIDATION_ERROR']],
      ['/api/reservations/{id}', 'delete', '401', ['UNAUTHENTICATED']],
      ['/api/reservations/{id}', 'delete', '404', ['NOT_FOUND']],
      ['/api/reservations/{id}', 'delete', '409', ['RESERVATION_STARTED']],
      ['/api/auth/register', 'post', '400', ['VALIDATION_ERROR']],
      ['/api/auth/register', 'post', '409', ['EMAIL_TAKEN']],
      ['/api/auth/login', 'post', '401', ['INVALID_CREDENTIALS']],
      ['/api/me', 'get', '401', ['UNAUTHENTICATED']],
      ['/api/me', 'patch', '400', ['VALIDATION_ERROR']],
      ['/api/me', 'patch', '401', ['UNAUTHENTICATED']],
      ['/api/me', 'patch', '403', ['FORBIDDEN']],
      ['/api/auth/demo', 'post', '404', ['NOT_FOUND']],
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
      ['/api/reservations/{id}/check-in', CheckInRequestSchema],
    ] as const)('gives a %s body example that the API accepts', (path, schema) => {
      const body = z
        .object({ examples: z.record(z.string(), z.object({ value: z.unknown() })) })
        .parse(document.paths[path]?.post?.requestBody?.content['application/json']);

      expect(Object.keys(body.examples)).not.toHaveLength(0);
      for (const example of Object.values(body.examples)) {
        expect(schema.safeParse(example.value).success).toBe(true);
      }
    });

    it('gives PATCH /api/me body examples that the API accepts', () => {
      const body = z
        .object({ examples: z.record(z.string(), z.object({ value: z.unknown() })) })
        .parse(document.paths['/api/me']?.patch?.requestBody?.content['application/json']);

      expect(Object.keys(body.examples)).not.toHaveLength(0);
      for (const example of Object.values(body.examples)) {
        expect(UpdateMeRequestSchema.safeParse(example.value).success).toBe(true);
      }
    });

    it('describes every tag', () => {
      expect(document.tags.map((tag) => tag.name).sort()).toEqual([
        'admin',
        'auth',
        'chargers',
        'energy',
        'health',
        'reservations',
      ]);
    });
  });
});
