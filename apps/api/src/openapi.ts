import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { cleanupOpenApiDoc } from 'nestjs-zod';

import { SESSION_COOKIE_NAME } from './auth/session-cookie';
import { APP_VERSION } from './common/app-version';

/**
 * Serves Swagger UI at `/api/docs` and the OpenAPI JSON at `/api/docs-json` (D-30).
 * Request and response schemas are generated from the shared Zod schemas through the DTOs.
 */
export function setupOpenApi(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('EV Charging Planner API')
    .setDescription(
      'Great Britain energy mix, the cleanest charging window and charger reservations. ' +
        'All instants are ISO 8601 in UTC; errors have the shape `{ "error": { code, message, details? } }`.',
    )
    .setVersion(APP_VERSION)
    .addTag('energy', 'Great Britain generation mix and the cleanest charging window.')
    .addTag('chargers', 'Charging stations and their busy times.')
    .addTag(
      'reservations',
      'Reservations of the signed-in user (the `ev_session` cookie; see `auth`). Times are ' +
        'half-open `[start, end)`.',
    )
    .addTag(
      'auth',
      'Accounts and sessions. Signing in sets the `ev_session` cookie (HttpOnly); requests that ' +
        'change data must be `application/json`.',
    )
    .addCookieAuth(SESSION_COOKIE_NAME)
    .addTag('health', 'Liveness and database status.')
    .addTag('admin', 'The admin panel: only for accounts with the ADMIN role (403 for others).')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  // Required by nestjs-zod: turns the Zod-generated schemas into valid OpenAPI.
  SwaggerModule.setup('docs', app, cleanupOpenApiDoc(document), { useGlobalPrefix: true });
}
