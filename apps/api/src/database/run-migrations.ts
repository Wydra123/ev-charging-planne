import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';

/**
 * Applies the SQL migrations from `migrationsFolder` that the database has not seen yet, in one
 * transaction. Already applied ones are skipped (Drizzle records them in
 * `drizzle.__drizzle_migrations`), so running it on every start is safe (D-142).
 *
 * Uses the migrator from `drizzle-orm`, a production dependency: the container needs no
 * `drizzle-kit`.
 */
export async function runMigrations(databaseUrl: string, migrationsFolder: string): Promise<void> {
  // Neon wakes a suspended database in about a second; 10 s leaves room for a slow start.
  const pool = new Pool({ connectionString: databaseUrl, connectionTimeoutMillis: 10_000 });
  try {
    await migrate(drizzle(pool), { migrationsFolder });
  } finally {
    await pool.end();
  }
}
