import type { DynamicModule } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { inject } from 'vitest';

import { DRIZZLE, type Database } from '../../src/database/database.tokens';
import * as schema from '../../src/database/schema';

export { pgErrorCode } from '../../src/database/pg-error';

export interface TestDatabase {
  db: Database;
  close: () => Promise<void>;
}

export function connectTestDatabase(): TestDatabase {
  const pool = new Pool({ connectionString: inject('databaseUrl') });
  return { db: drizzle(pool, { schema }), close: () => pool.end() };
}

export function testDatabaseModule(db: Database): DynamicModule {
  return {
    module: TestDatabaseModule,
    global: true,
    providers: [{ provide: DRIZZLE, useValue: db }],
    exports: [DRIZZLE],
  };
}

class TestDatabaseModule {}

export async function resetDatabase(db: Database): Promise<void> {
  await db.execute(sql`TRUNCATE reservations, chargers, sessions, users, audit_log, api_traffic`);
}
