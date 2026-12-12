import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { ReservationSchema } from '@ev/shared';
import { eq } from 'drizzle-orm';
import { InquirerService } from 'nest-commander';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { chargers, reservations } from '../src/database/schema';
import { seedChargers } from '../src/database/seed/seed-chargers';
import { connectTestDatabase, resetDatabase } from './db/test-database';
import { insertSignedInUser, type SignedInUser } from './db/test-users';
import { type CliRunOptions, runCli } from './run-cli';

// Winter: UK time equals UTC, except in the test that sets a summer `now`.
const NOW = '2027-01-10T08:00:00Z';

describe('CLI reserve and cancel', () => {
  const { db, close } = connectTestDatabase();
  let dir: string;
  let configPath: string;
  let london: string;
  let cliUser: SignedInUser;
  let other: SignedInUser;

  /** Runs `ev <args>` on the test database as the user signed in with `ev login`. */
  const ev = (args: string[], options: Omit<CliRunOptions, 'database' | 'configPath'> = {}) =>
    runCli(args, undefined, { database: db, configPath, now: NOW, ...options });

  const reserve = (start: string, hours = '2', charger = 'LDN-01') =>
    ev(['reserve', '--charger', charger, '--start', start, '--hours', String(hours)]);

  /** Inserts an active reservation of `owner` on the London charger and returns its id. */
  const insert = async (start: string, end: string, owner = cliUser) => {
    const [row] = await db
      .insert(reservations)
      .values({
        chargerId: london,
        userId: owner.id,
        startAt: new Date(start),
        endAt: new Date(end),
      })
      .returning({ id: reservations.id });
    return row?.id ?? '';
  };

  const stored = () => db.select().from(reservations).orderBy(reservations.startAt);

  beforeEach(async () => {
    await resetDatabase(db);
    await seedChargers(db);
    const [row] = await db
      .select({ id: chargers.id })
      .from(chargers)
      .where(eq(chargers.code, 'LDN-01'));
    london = row?.id ?? '';
    cliUser = await insertSignedInUser(db, 'cli@example.com');
    other = await insertSignedInUser(db, 'other@example.com');
    dir = await mkdtemp(join(tmpdir(), 'ev-cli-'));
    configPath = join(dir, 'ev-cli', 'config.json');
    await mkdir(dirname(configPath), { recursive: true });
    await writeFile(configPath, JSON.stringify({ sessionToken: cliUser.token }));
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  afterAll(async () => {
    await close();
  });

  describe('ev reserve with options', () => {
    it('reserves the charger for the signed-in user', async () => {
      const { output } = await reserve('2027-01-10 10:00');

      expect(output.stdout).toContain('Reserved LDN-01 King’s Cross Rapid, London');
      expect(output.stdout).toContain('2027-01-10 10:00–12:00 UTC');
      expect(output.exitCode).toBeUndefined();
      const [row] = await stored();
      expect(row).toMatchObject({
        chargerId: london,
        userId: cliUser.id,
        startAt: new Date('2027-01-10T10:00:00Z'),
        endAt: new Date('2027-01-10T12:00:00Z'),
        status: 'ACTIVE',
      });
    });

    it('matches the charger code case-insensitively and prints the API response with --json', async () => {
      const { output } = await ev([
        'reserve',
        '--charger',
        'ldn-01',
        '--start',
        '2027-01-10 10:00',
        '--hours',
        '1',
        '--json',
      ]);

      const reservation = ReservationSchema.parse(JSON.parse(output.stdout));
      expect(reservation).toMatchObject({
        start: '2027-01-10T10:00:00.000Z',
        end: '2027-01-10T11:00:00.000Z',
        charger: { code: 'LDN-01' },
      });
    });

    it('reads the start as UK summer time (BST, UTC+1)', async () => {
      const { output } = await ev(
        ['reserve', '--charger', 'LDN-01', '--start', '2027-07-10 10:00', '--hours', '2'],
        { now: '2027-07-01T08:00:00Z' },
      );

      expect(output.stdout).toContain(
        '2027-07-10 09:00–11:00 UTC (2027-07-10 10:00–12:00 UK time)',
      );
      const [row] = await stored();
      expect(row?.startAt).toEqual(new Date('2027-07-10T09:00:00Z'));
    });

    it('exits with 2 and names the booking in the way when the time is taken', async () => {
      await insert('2027-01-10T10:00:00Z', '2027-01-10T12:00:00Z', other);

      const { output } = await reserve('2027-01-10 11:00');

      expect(output.stderr).toContain(
        'Error: The charger is already reserved at this time. (SLOT_TAKEN)',
      );
      expect(output.stderr).toContain(
        'Already booked 2027-01-10 10:00–12:00 UTC (2027-01-10 10:00–12:00 UK time).',
      );
      expect(output.exitCode).toBe(2);
      expect(await stored()).toHaveLength(1);
    });

    it('exits with 1 when a booking rule is broken', async () => {
      const { output } = await reserve('2027-01-10 07:00');

      expect(output.stderr).toContain('(RESERVATION_IN_PAST)');
      expect(output.exitCode).toBe(1);
    });

    it('exits with 1 for a duration the API rejects', async () => {
      const { output } = await reserve('2027-01-10 10:00', '7');

      expect(output.stderr).toContain('(INVALID_DURATION)');
      expect(output.exitCode).toBe(1);
    });

    it('exits with 1 for hours that are not a number', async () => {
      const { output } = await reserve('2027-01-10 10:00', 'two');

      expect(output.stderr).toContain('Invalid input: hours:');
      expect(output.exitCode).toBe(1);
    });

    it('exits with 1 and lists the codes for an unknown charger', async () => {
      const { output } = await reserve('2027-01-10 10:00', '2', 'XXX-99');

      expect(output.stderr).toContain(
        'Unknown charger "XXX-99". Available: BRS-01, CDF-01, EDI-01, LDN-01, MAN-01. (NOT_FOUND)',
      );
      expect(output.exitCode).toBe(1);
    });

    it('exits with 1 for a start that is not YYYY-MM-DD HH:mm', async () => {
      const { output } = await reserve('2027-01-10T10:00:00Z');

      expect(output.stderr).toContain('Invalid start "2027-01-10T10:00:00Z"');
      expect(output.stderr).toContain('(VALIDATION_ERROR)');
      expect(output.exitCode).toBe(1);
    });

    it('exits with 1 instead of prompting when options are missing and there is no terminal', async () => {
      const { output } = await ev(['reserve', '--charger', 'LDN-01']);

      expect(output.stderr).toContain('Missing --start, --hours.');
      expect(output.exitCode).toBe(1);
      expect(await stored()).toHaveLength(0);
    });
  });

  describe('ev reserve wizard', () => {
    it('asks for everything without options and reserves after confirmation', async () => {
      const { output } = await ev(['reserve'], {
        answers: ['LDN-01', '2027-01-10 10:00', '2', true],
      });

      expect(output.stdout).toContain('Reserved LDN-01');
      const [row] = await stored();
      expect(row?.startAt).toEqual(new Date('2027-01-10T10:00:00Z'));
    });

    it('asks only for the options that were not given', async () => {
      // Answers are matched to questions by position; the charger question is skipped.
      const { output } = await ev(['reserve', '--charger', 'MAN-01'], {
        answers: [undefined, '2027-01-10 10:00', '3', true],
      });

      expect(output.stdout).toContain('Reserved MAN-01');
      expect(output.stdout).toContain('2027-01-10 10:00–13:00 UTC');
    });

    it('reserves nothing when not confirmed', async () => {
      const { output } = await ev(['reserve'], {
        answers: ['LDN-01', '2027-01-10 10:00', '2', false],
      });

      expect(output.stdout).toContain('Nothing reserved.');
      expect(output.exitCode).toBeUndefined();
      expect(await stored()).toHaveLength(0);
    });
  });

  describe('ev cancel', () => {
    it('cancels an own reservation, after which the time is free again', async () => {
      const id = await insert('2027-01-10T10:00:00Z', '2027-01-10T12:00:00Z');

      const { output } = await ev(['cancel', id]);

      expect(output.stdout).toContain(`Reservation ${id} is cancelled.`);
      expect(output.exitCode).toBeUndefined();
      const [row] = await stored();
      expect(row?.status).toBe('CANCELLED');
      const again = await reserve('2027-01-10 10:00');
      expect(again.output.exitCode).toBeUndefined();
    });

    it('exits with 1 for another user’s reservation and leaves it active', async () => {
      const id = await insert('2027-01-10T10:00:00Z', '2027-01-10T12:00:00Z', other);

      const { output } = await ev(['cancel', id]);

      expect(output.stderr).toContain('Reservation not found. (NOT_FOUND)');
      expect(output.exitCode).toBe(1);
      const [row] = await stored();
      expect(row?.status).toBe('ACTIVE');
    });

    it('exits with 2 for a reservation that has started', async () => {
      const id = await insert('2027-01-10T07:00:00Z', '2027-01-10T09:00:00Z');

      const { output } = await ev(['cancel', id]);

      expect(output.stderr).toContain('(RESERVATION_STARTED)');
      expect(output.exitCode).toBe(2);
    });

    it('exits with 1 for an id that is not a UUID', async () => {
      const { output } = await ev(['cancel', 'abc']);

      expect(output.stderr).toContain('Invalid input: id:');
      expect(output.exitCode).toBe(1);
    });

    it('exits with 1 without an id', async () => {
      const { commanderExitCode } = await ev(['cancel']);

      expect(commanderExitCode).toBe(1);
    });
  });

  describe('without signing in (D-145)', () => {
    beforeEach(async () => {
      await rm(configPath);
    });

    it('reserves nothing and suggests ev login', async () => {
      const { output } = await reserve('2027-01-10 10:00');

      expect(output.stderr).toBe(
        'Error: Sign in to continue. (UNAUTHENTICATED)\nRun `ev login` first.\n',
      );
      expect(output.exitCode).toBe(1);
      expect(await stored()).toHaveLength(0);
    });

    it('does not start the wizard', async () => {
      // `ask` is `prompt`, bound when the service is created inside `runCli`.
      const ask = vi.spyOn(InquirerService.prototype, 'prompt');
      try {
        const { output } = await ev(['reserve'], {
          answers: ['LDN-01', '2027-01-10 10:00', '2', true],
        });

        expect(output.exitCode).toBe(1);
        expect(ask).not.toHaveBeenCalled();
      } finally {
        ask.mockRestore();
      }
    });

    it('cancels nothing and suggests ev login', async () => {
      const id = await insert('2027-01-10T10:00:00Z', '2027-01-10T12:00:00Z');

      const { output } = await ev(['cancel', id]);

      expect(output.stderr).toContain('Run `ev login` first.');
      expect(output.exitCode).toBe(1);
      const [row] = await stored();
      expect(row?.status).toBe('ACTIVE');
    });
  });
});
