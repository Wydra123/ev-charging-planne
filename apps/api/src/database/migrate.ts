import { join } from 'node:path';

import { z } from 'zod';

import { EnvSchema } from '../common/config/app-config';
import { runMigrations } from './run-migrations';

const MIGRATIONS_FOLDER = join(__dirname, '..', '..', 'src', 'database', 'migrations');

async function main(): Promise<void> {
  const env = EnvSchema.pick({ DATABASE_URL: true }).safeParse(process.env);
  if (!env.success) {
    throw new Error(`Invalid environment configuration:\n${z.prettifyError(env.error)}`);
  }

  await runMigrations(env.data.DATABASE_URL, MIGRATIONS_FOLDER);
  console.log('Database migrations are up to date.');
}

function describeError(error: unknown): string {
  if (!(error instanceof Error)) {
    return String(error);
  }
  return error.cause instanceof Error
    ? `${error.message.split('\n')[0]} (${error.cause.message})`
    : error.message;
}

main().catch((error: unknown) => {
  console.error(`Database migration failed: ${describeError(error)}`);
  process.exitCode = 1;
});
