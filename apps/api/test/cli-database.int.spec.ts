import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { ChargerSchema, ReservationSchema } from '@ev/shared';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';

import { chargers, reservations } from '../src/database/schema';
import { seedChargers } from '../src/database/seed/seed-chargers';
import { connectTestDatabase, resetDatabase } from './db/test-database';
import { insertSignedInUser, type SignedInUser } from './db/test-users';
import { runCli } from './run-cli';

const NOW = '2027-01-10T08:00:00Z';

describe('CLI commands on the database', () => {
  const { db, close } = connectTestDatabase();
  let dir: string;
  let configPath: string;
  let cliUser: SignedInUser;

  /** Saves `token` as the session of the CLI, like `ev login` does. */
  const signIn = (token: string) => writeFile(configPath, JSON.stringify({ sessionToken: token }));

  /** Runs `ev <args>` on the test database with the CLI config in `configPath`. */
  const ev = (...args: string[]) => runCli(args, undefined, { database: db, configPath, now: NOW });

  beforeEach(async () => {
    await resetDatabase(db);
    await seedChargers(db);
    dir = await mkdtemp(join(tmpdir(), 'ev-cli-'));
    configPath = join(dir, 'ev-cli', 'config.json');
    await mkdir(dirname(configPath), { recursive: true });
    cliUser = await insertSignedInUser(db, 'cli@example.com');
    await signIn(cliUser.token);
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

    it('works without signing in (D-145)', async () => {
      await rm(configPath);

      const { output } = await ev('chargers');

      expect(output.exitCode).toBeUndefined();
    });
  });

  describe('ev reservations', () => {
    beforeEach(async () => {
      const other = await insertSignedInUser(db, 'other@example.com');
      const [london] = await db.select({ id: chargers.id }).from(chargers).limit(1);
      const chargerId = london?.id ?? '';
      await db.insert(reservations).values([
        {
          chargerId,
          userId: cliUser.id,
          startAt: new Date('2027-01-10T10:00:00Z'),
          endAt: new Date('2027-01-10T12:00:00Z'),
        },
        {
          chargerId,
          userId: other.id,
          startAt: new Date('2027-01-11T10:00:00Z'),
          endAt: new Date('2027-01-11T12:00:00Z'),
        },
      ]);
    });

    it('lists only the reservations of the user signed in with ev login', async () => {
      const { output } = await ev('reservations', '--json');

      const listed = ReservationSchema.array().parse(JSON.parse(output.stdout));
      expect(listed.map((reservation) => reservation.start)).toEqual(['2027-01-10T10:00:00.000Z']);
    });

    it('shows a table with the state and who is signed in', async () => {
      const { output } = await ev('reservations');

      expect(output.stdout).toMatch(/2027-01-10 10:00–12:00 UTC\s*│\s*Upcoming/);
      expect(output.stdout).toContain('Signed in as cli@example.com');
    });

    it('exits with 1 and suggests ev login when not signed in', async () => {
      await rm(configPath);

      const { output } = await ev('reservations');

      expect(output.stderr).toBe(
        'Error: Sign in to continue. (UNAUTHENTICATED)\nRun `ev login` first.\n',
      );
      expect(output.stdout).toBe('');
      expect(output.exitCode).toBe(1);
    });

    it('exits with 1 when the saved session has expired', async () => {
      await signIn(
        (await insertSignedInUser(db, 'old@example.com', new Date('2027-01-10T07:59:59Z'))).token,
      );

      const { output } = await ev('reservations');

      expect(output.stderr).toContain('Run `ev login` first.');
      expect(output.exitCode).toBe(1);
    });

    it('exits with 1 and keeps a broken config file', async () => {
      await writeFile(configPath, 'not json');

      const { output } = await ev('reservations');

      expect(output.stderr).toContain(
        `Invalid CLI config ${configPath}: it is not valid JSON. Fix the file, or delete it and ` +
          'sign in again with `ev login`',
      );
      expect(output.exitCode).toBe(1);
      expect(await readFile(configPath, 'utf8')).toBe('not json');
    });
  });
});
