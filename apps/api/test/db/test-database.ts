import type { DynamicModule } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { inject } from 'vitest';

import { DRIZZLE, type Database } from '../../src/database/database.tokens';
import * as schema from '../../src/database/schema';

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
  await db.execute(sql`TRUNCATE reservations, chargers`);
}

/**
 * SQLSTATE of a failed query, e.g. `23P01` for an exclusion violation. Drizzle wraps the `pg` error,
 * so the code is looked up along the `cause` chain.
 */
export function pgErrorCode(error: unknown): string | undefined {
  for (let current = error; current instanceof Error; current = current.cause) {
    if ('code' in current && typeof current.code === 'string') {
      return current.code;
    }
  }
  return undefined;
}
