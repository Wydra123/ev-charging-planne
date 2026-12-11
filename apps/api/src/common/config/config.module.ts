import { Global, Module } from '@nestjs/common';

import {
  APP_CONFIG,
  type AppConfig,
  DATABASE_CONFIG,
  type DatabaseConfig,
  parseEnv,
} from './app-config';

/**
 * Reads `process.env` for the HTTP app; everything else injects {@link APP_CONFIG} or
 * {@link DATABASE_CONFIG}. The CLI has its own `CliConfigModule`.
 */
@Global()
@Module({
  providers: [
    { provide: APP_CONFIG, useFactory: () => parseEnv(process.env) },
    {
      provide: DATABASE_CONFIG,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig): DatabaseConfig => ({ DATABASE_URL: config.DATABASE_URL }),
    },
  ],
  exports: [APP_CONFIG, DATABASE_CONFIG],
})
export class ConfigModule {}
