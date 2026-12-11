import type { INestApplication } from '@nestjs/common';

/**
 * Application-wide HTTP settings shared by the server (main.ts) and HTTP tests,
 * so tests exercise the same routes as production.
 */
export function configureApp<T extends INestApplication>(app: T): T {
  app.setGlobalPrefix('api');
  return app;
}
