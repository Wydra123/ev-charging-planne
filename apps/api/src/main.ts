import 'reflect-metadata';

import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

import { AppModule } from './app.module';
import { configureApp } from './app.setup';
import { APP_CONFIG, type AppConfig } from './common/config/app-config';
import { setupOpenApi } from './openapi';

async function bootstrap(): Promise<void> {
  const app = configureApp(await NestFactory.create(AppModule));
  const config = app.get<AppConfig>(APP_CONFIG);

  app.enableCors({ origin: config.CORS_ORIGIN, credentials: true });
  app.enableShutdownHooks();
  setupOpenApi(app);

  await app.listen(config.PORT);
  Logger.log(`API listening on http://localhost:${config.PORT}/api`, 'Bootstrap');
}

bootstrap().catch((error: unknown) => {
  Logger.error(
    error instanceof Error ? (error.stack ?? error.message) : String(error),
    'Bootstrap',
  );
  process.exit(1);
});
