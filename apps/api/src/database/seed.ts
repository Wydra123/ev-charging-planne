// Entry point of `pnpm --filter api db:seed` (and `node dist/database/seed.js` in production).
// Runs without Nest: it only needs the database.
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { z } from 'zod';

import { SystemClock } from '../common/clock';
import { EnvSchema } from '../common/config/app-config';
import * as schema from './schema';
import { seedChargers } from './seed/seed-chargers';
import { seedDemoAccount } from './seed/seed-demo-account';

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
    const db = drizzle(pool, { schema });
    const count = await seedChargers(db);
    console.log(`Seeded ${count} chargers.`);
    // After the chargers, which the demo reservations point to.
    const demo = await seedDemoAccount(db, new SystemClock().now());
    const skipped = demo.skipped > 0 ? ` (${demo.skipped} skipped: the charger was taken)` : '';
    console.log(`Seeded the demo account with ${demo.reservations} reservations${skipped}.`);
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
