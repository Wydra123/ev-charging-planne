import type { INestApplication } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { ZodValidationPipe } from 'nestjs-zod';

import { AllExceptionsFilter } from './common/errors/all-exceptions.filter';
import { JsonOnlyGuard } from './common/http/json-only.guard';

/**
 * Application-wide HTTP settings shared by the server (main.ts) and HTTP tests,
 * so tests exercise the same routes, validation and error format as production.
 */
export function configureApp<T extends INestApplication>(app: T): T {
  app.setGlobalPrefix('api');
  // Validates every parameter typed with a `createZodDto` class against its shared schema.
  app.useGlobalPipes(new ZodValidationPipe());
  app.useGlobalFilters(new AllExceptionsFilter(app.get(HttpAdapterHost)));
  // Cross-site requests cannot use the session cookie (D-152).
  app.useGlobalGuards(new JsonOnlyGuard());
  return app;
}
