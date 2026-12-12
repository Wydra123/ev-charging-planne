// Entry point of `node dist/database/migrate.js`: the api container runs it before `dist/main.js`
// (D-142). Runs without Nest: it only needs the database.
import { join } from 'node:path';

import { z } from 'zod';

import { EnvSchema } from '../common/config/app-config';
import { runMigrations } from './run-migrations';

// The SQL is not compiled: it stays in src/ (shipped through "files" in package.json), and this
// file runs from dist/database/.
const MIGRATIONS_FOLDER = join(__dirname, '..', '..', 'src', 'database', 'migrations');

async function main(): Promise<void> {
  const env = EnvSchema.pick({ DATABASE_URL: true }).safeParse(process.env);
  if (!env.success) {
    throw new Error(`Invalid environment configuration:\n${z.prettifyError(env.error)}`);
  }

  await runMigrations(env.data.DATABASE_URL, MIGRATIONS_FOLDER);
  console.log('Database migrations are up to date.');
}

/** Drizzle wraps the `pg` error ("Failed query: …"); the reason, e.g. a wrong password, is in `cause`. */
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
  // A non-zero exit stops the container before the server starts, so a failed deployment
  // never replaces the running one (D-142).
  process.exitCode = 1;
});
