import { PostgreSqlContainer } from '@testcontainers/postgresql';
import type { TestProject } from 'vitest/node';

import { runMigrations } from '../../src/database/run-migrations';
import { MIGRATIONS_FOLDER } from './migrations-folder';

declare module 'vitest' {
  export interface ProvidedContext {
    databaseUrl: string;
  }
}

export default async function setup(project: TestProject): Promise<() => Promise<void>> {
  const container = await new PostgreSqlContainer('postgres:17-alpine').start();
  const databaseUrl = container.getConnectionUri();

  await runMigrations(databaseUrl, MIGRATIONS_FOLDER);

  project.provide('databaseUrl', databaseUrl);
  return async () => {
    await container.stop();
  };
}
