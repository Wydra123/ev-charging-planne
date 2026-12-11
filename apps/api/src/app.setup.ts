import type { INestApplication } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';

import { AllExceptionsFilter } from './common/errors/all-exceptions.filter';

/**
 * Application-wide HTTP settings shared by the server (main.ts) and HTTP tests,
 * so tests exercise the same routes and error format as production.
 */
export function configureApp<T extends INestApplication>(app: T): T {
  app.setGlobalPrefix('api');
  app.useGlobalFilters(new AllExceptionsFilter(app.get(HttpAdapterHost)));
  return app;
}
