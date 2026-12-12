import { randomBytes } from 'node:crypto';
import { readdirSync } from 'node:fs';

import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';

import { runMigrations } from '../src/database/run-migrations';
import { MIGRATIONS_FOLDER } from './db/migrations-folder';

describe('runMigrations (run by the api container on start)', () => {
  // A database of its own: the shared one is already migrated by the global setup.
  const name = `migrate_${randomBytes(4).toString('hex')}`;
  const admin = new Pool({ connectionString: inject('databaseUrl') });
  const url = new URL(inject('databaseUrl'));
  url.pathname = `/${name}`;
  const fresh = new Pool({ connectionString: url.toString() });

  const sqlFiles = readdirSync(MIGRATIONS_FOLDER).filter((file) => file.endsWith('.sql'));

  const appliedCount = async () => {
    const { rows } = await fresh.query<{ count: string }>(
      'SELECT count(*) FROM drizzle.__drizzle_migrations',
    );
    return Number(rows[0]?.count);
  };

  beforeAll(async () => {
    await admin.query(`CREATE DATABASE ${name}`);
  });

  afterAll(async () => {
    await fresh.end();
    await admin.query(`DROP DATABASE ${name} WITH (FORCE)`);
    await admin.end();
  });

  it('creates the schema on an empty database, including the hand-written constraint', async () => {
    await runMigrations(url.toString(), MIGRATIONS_FOLDER);

    const tables = await fresh.query<{ table_name: string }>(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY 1",
    );
    expect(tables.rows.map((row) => row.table_name)).toEqual([
      'api_traffic',
      'audit_log',
      'chargers',
      'reservations',
      'sessions',
      'users',
    ]);
    const exclusion = await fresh.query(
      "SELECT 1 FROM pg_constraint WHERE conname = 'reservations_no_overlap' AND contype = 'x'",
    );
    expect(exclusion.rowCount).toBe(1);
    expect(await appliedCount()).toBe(sqlFiles.length);
  });

  it('does nothing when run again, as on every container restart', async () => {
    await runMigrations(url.toString(), MIGRATIONS_FOLDER);

    expect(await appliedCount()).toBe(sqlFiles.length);
  });
});
