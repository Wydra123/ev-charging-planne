import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { cleanupOpenApiDoc } from 'nestjs-zod';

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
    .build();

  const document = SwaggerModule.createDocument(app, config);
  // Required by nestjs-zod: turns the Zod-generated schemas into valid OpenAPI.
  SwaggerModule.setup('docs', app, cleanupOpenApiDoc(document), { useGlobalPrefix: true });
}
