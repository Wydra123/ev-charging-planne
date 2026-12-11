import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { ChargerSchema, ReservationSchema } from '@ev/shared';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';

import { chargers, reservations } from '../src/database/schema';
import { seedChargers } from '../src/database/seed/seed-chargers';
import { connectTestDatabase, resetDatabase } from './db/test-database';
import { runCli } from './run-cli';

const CLI_CLIENT = '3c9f2d1a-7b4e-4c8a-9e6f-1a2b3c4d5e6f';
const OTHER_CLIENT = '8d2e4f6a-1b3c-4d5e-8f7a-9b0c1d2e3f4a';
const NOW = '2027-01-10T08:00:00Z';

describe('CLI commands on the database', () => {
  const { db, close } = connectTestDatabase();
  let dir: string;
  let configPath: string;

  /** Runs `ev <args>` on the test database with the CLI config in `configPath`. */
  const ev = (...args: string[]) => runCli(args, undefined, { database: db, configPath, now: NOW });

  beforeEach(async () => {
    await resetDatabase(db);
    await seedChargers(db);
    dir = await mkdtemp(join(tmpdir(), 'ev-cli-'));
    configPath = join(dir, 'ev-cli', 'config.json');
    await mkdir(dirname(configPath), { recursive: true });
    await writeFile(configPath, JSON.stringify({ clientId: CLI_CLIENT }));
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  afterAll(async () => {
    await close();
  });

  describe('ev chargers', () => {
    it('lists the chargers as a table', async () => {
      const { output } = await ev('chargers');

      expect(output.stdout).toMatch(/LDN-01\s*│\s*King’s Cross Rapid\s*│\s*London/);
      expect(output.stdout.match(/\d+(\.\d+)? kW/g)).toHaveLength(5);
      expect(output.exitCode).toBeUndefined();
    });

    it('prints the API response with --json', async () => {
      const { output } = await ev('chargers', '--json');

      const listed = ChargerSchema.array().parse(JSON.parse(output.stdout));
      expect(listed.map((charger) => charger.code)).toEqual([
        'BRS-01',
        'CDF-01',
        'EDI-01',
        'LDN-01',
        'MAN-01',
      ]);
    });
  });

  describe('ev reservations', () => {
    beforeEach(async () => {
      const [london] = await db.select({ id: chargers.id }).from(chargers).limit(1);
      const chargerId = london?.id ?? '';
      await db.insert(reservations).values([
        {
          chargerId,
          clientId: CLI_CLIENT,
          startAt: new Date('2027-01-10T10:00:00Z'),
          endAt: new Date('2027-01-10T12:00:00Z'),
        },
        {
          chargerId,
          clientId: OTHER_CLIENT,
          startAt: new Date('2027-01-11T10:00:00Z'),
          endAt: new Date('2027-01-11T12:00:00Z'),
        },
      ]);
    });

    it('lists only the reservations of the client id from the CLI config', async () => {
      const { output } = await ev('reservations', '--json');

      const listed = ReservationSchema.array().parse(JSON.parse(output.stdout));
      expect(listed.map((reservation) => reservation.start)).toEqual(['2027-01-10T10:00:00.000Z']);
    });

    it('shows a table with the state and the client id', async () => {
      const { output } = await ev('reservations');

      expect(output.stdout).toMatch(/2027-01-10 10:00–12:00 UTC\s*│\s*Upcoming/);
      expect(output.stdout).toContain(`Client id ${CLI_CLIENT} (${configPath})`);
    });

    it('creates a client id on first use and lists nothing for it', async () => {
      await rm(configPath);

      const { output } = await ev('reservations');

      expect(output.stdout).toContain('No reservations yet.');
      expect(output.stdout).toMatch(/Client id [0-9a-f-]{36} /);
    });

    it('exits with 1 and keeps a broken config file', async () => {
      await writeFile(configPath, 'not json');

      const { output } = await ev('reservations');

      expect(output.stderr).toContain(`Invalid CLI config ${configPath}: it is not valid JSON`);
      expect(output.exitCode).toBe(1);
    });
  });
});
