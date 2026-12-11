import { homedir } from 'node:os';

import { Global, Module } from '@nestjs/common';

import { DATABASE_CONFIG, parseDatabaseEnv } from '../common/config/app-config';
import { CLI_CONFIG_PATH, cliConfigPath } from './cli-config';

/**
 * Reads `process.env` for the CLI. It needs only the database, not the HTTP settings such as
 * `CORS_ORIGIN`, so it does not use the app's `ConfigModule` (D-140).
 */
@Global()
@Module({
  providers: [
    { provide: DATABASE_CONFIG, useFactory: () => parseDatabaseEnv(process.env) },
    { provide: CLI_CONFIG_PATH, useFactory: () => cliConfigPath(process.env, homedir()) },
  ],
  exports: [DATABASE_CONFIG, CLI_CONFIG_PATH],
})
export class CliConfigModule {}
