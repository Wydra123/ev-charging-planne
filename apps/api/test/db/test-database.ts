import type { DynamicModule } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { inject } from 'vitest';

import { DRIZZLE, type Database } from '../../src/database/database.tokens';
import * as schema from '../../src/database/schema';

// Re-exported so integration tests import database helpers from one place.
export { pgErrorCode } from '../../src/database/pg-error';

export interface TestDatabase {
  db: Database;
  close: () => Promise<void>;
}

/** Connects to the container started in `global-setup.ts`. */
export function connectTestDatabase(): TestDatabase {
  const pool = new Pool({ connectionString: inject('databaseUrl') });
  return { db: drizzle(pool, { schema }), close: () => pool.end() };
}

/**
 * Stands in for `DatabaseModule` in e2e tests: provides the test database under the same token,
 * without reading the environment or closing a pool the test still owns.
 */
export function testDatabaseModule(db: Database): DynamicModule {
  return {
    module: TestDatabaseModule,
    global: true,
    providers: [{ provide: DRIZZLE, useValue: db }],
    exports: [DRIZZLE],
  };
}

class TestDatabaseModule {}

/** Empties all tables, so every test starts from a clean database. */
export async function resetDatabase(db: Database): Promise<void> {
  await db.execute(sql`TRUNCATE reservations, chargers, sessions, users, audit_log, api_traffic`);
}
