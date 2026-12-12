import { PostgreSqlContainer } from '@testcontainers/postgresql';
import type { TestProject } from 'vitest/node';

import { runMigrations } from '../../src/database/run-migrations';
import { MIGRATIONS_FOLDER } from './migrations-folder';

declare module 'vitest' {
  export interface ProvidedContext {
    databaseUrl: string;
  }
}

/**
 * Starts one Postgres 17 container for the whole run (the version from docker-compose.yml) and
 * applies the real migrations, including the hand-written EXCLUDE constraint (D-127).
 */
export default async function setup(project: TestProject): Promise<() => Promise<void>> {
  const container = await new PostgreSqlContainer('postgres:17-alpine').start();
  const databaseUrl = container.getConnectionUri();

  // The same code the api container runs on start (D-142).
  await runMigrations(databaseUrl, MIGRATIONS_FOLDER);

  project.provide('databaseUrl', databaseUrl);
  return async () => {
    await container.stop();
  };
}
