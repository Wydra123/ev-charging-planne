// Entry point of `pnpm --filter api db:seed` (and `node dist/database/seed.js` in production).
// Runs without Nest: it only needs the database.
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { z } from 'zod';

import { EnvSchema } from '../common/config/app-config';
import * as schema from './schema';
import { seedChargers } from './seed/seed-chargers';

async function main(): Promise<void> {
  const env = EnvSchema.pick({ DATABASE_URL: true }).safeParse(process.env);
  if (!env.success) {
    throw new Error(`Invalid environment configuration:\n${z.prettifyError(env.error)}`);
  }

  const pool = new Pool({
    connectionString: env.data.DATABASE_URL,
    connectionTimeoutMillis: 5_000,
  });
  try {
    const count = await seedChargers(drizzle(pool, { schema }));
    console.log(`Seeded ${count} chargers.`);
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
