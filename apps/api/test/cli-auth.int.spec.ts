import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { eq } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { hashPassword } from '../src/auth/password';
import { hashSessionToken } from '../src/auth/session-token';
import { sessions, users } from '../src/database/schema';
import { connectTestDatabase, resetDatabase } from './db/test-database';
import { type CliRunOptions, runCli } from './run-cli';

const NOW = '2027-01-10T08:00:00Z';
const EMAIL = 'kasia@example.com';
const PASSWORD = 'Charge#2026';

// Strict: the file holds the session token and nothing else (D-155).
const ConfigFileSchema = z.strictObject({ sessionToken: z.string().optional() });

describe('ev login and ev logout (D-145)', () => {
  const { db, close } = connectTestDatabase();
  let passwordHash: string;
  let dir: string;
  let configPath: string;

  /** Runs `ev <args>` on the test database with the CLI config in `configPath`. */
  const ev = (args: string[], options: Omit<CliRunOptions, 'database' | 'configPath'> = {}) =>
    runCli(args, undefined, { database: db, configPath, now: NOW, ...options });

  const login = (password = PASSWORD) => ev(['login', '--email', EMAIL], { password });
  const savedConfig = async () =>
    ConfigFileSchema.parse(JSON.parse(await readFile(configPath, 'utf8')));
  const storedSessions = () => db.select().from(sessions);

  beforeAll(async () => {
    passwordHash = await hashPassword(PASSWORD);
  });

  beforeEach(async () => {
    await resetDatabase(db);
    await db.insert(users).values({ email: EMAIL, firstName: 'Kasia', passwordHash });
    dir = await mkdtemp(join(tmpdir(), 'ev-cli-'));
    configPath = join(dir, 'ev-cli', 'config.json');
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  afterAll(async () => {
    await close();
  });

  describe('ev login', () => {
    it('signs in with --email and EV_PASSWORD and keeps the token in the config file', async () => {
      const { output } = await login();

      expect(output.stdout).toBe(
        'Signed in as Kasia (kasia@example.com) until 2027-02-09 08:00 UTC.\n',
      );
      expect(output.exitCode).toBeUndefined();
      const { sessionToken } = await savedConfig();
      const [session] = await storedSessions();
      expect(session?.tokenHash).toBe(hashSessionToken(sessionToken ?? ''));
    });

    it('takes the e-mail in any case, like the API', async () => {
      const { output } = await ev(['login', '--email', ' Kasia@Example.COM'], {
        password: PASSWORD,
      });

      expect(output.stdout).toContain('Signed in as Kasia (kasia@example.com)');
    });

    it('asks for the e-mail and the password in a terminal', async () => {
      const { output } = await ev(['login'], { answers: [EMAIL, PASSWORD] });

      expect(output.stdout).toContain('Signed in as Kasia');
      expect((await savedConfig()).sessionToken).toBeDefined();
    });

    it('asks only for the password when --email is given', async () => {
      // Answers are matched to questions by position; the e-mail question is skipped.
      const { output } = await ev(['login', '--email', EMAIL], {
        answers: [undefined, PASSWORD],
      });

      expect(output.stdout).toContain('Signed in as Kasia');
    });

    it('exits with 1 for a wrong password and saves nothing', async () => {
      const { output } = await login('Charge#2027');

      expect(output.stderr).toContain('Wrong e-mail or password. (INVALID_CREDENTIALS)');
      expect(output.exitCode).toBe(1);
      await expect(readFile(configPath, 'utf8')).rejects.toThrow(/ENOENT/);
      expect(await storedSessions()).toHaveLength(0);
    });

    it('exits with 1 for an account an admin has blocked and saves nothing (D-221)', async () => {
      await db
        .update(users)
        .set({ blockedAt: new Date(NOW) })
        .where(eq(users.email, EMAIL));

      const { output } = await login(PASSWORD);

      expect(output.stderr).toContain(
        'This account has been blocked by an admin. (ACCOUNT_BLOCKED)',
      );
      expect(output.exitCode).toBe(1);
      expect(await storedSessions()).toHaveLength(0);
    });

    it('exits with 1 instead of prompting when there is no terminal', async () => {
      const { output } = await ev(['login', '--email', EMAIL]);

      expect(output.stderr).toContain(
        'Missing the EV_PASSWORD environment variable. Provide it, or run in a terminal to be asked.',
      );
      expect(output.exitCode).toBe(1);
    });

    it('names both missing inputs', async () => {
      const { output } = await ev(['login']);

      expect(output.stderr).toContain(
        'Missing --email and the EV_PASSWORD environment variable. Provide them,',
      );
    });

    it('ends the previous session when signing in again', async () => {
      await login();
      const first = (await savedConfig()).sessionToken ?? '';

      await login();

      const second = (await savedConfig()).sessionToken ?? '';
      expect(second).not.toBe(first);
      expect((await storedSessions()).map((session) => session.tokenHash)).toEqual([
        hashSessionToken(second),
      ]);
    });
  });

  describe('ev logout', () => {
    it('ends the session in the database and forgets the token', async () => {
      await login();

      const { output } = await ev(['logout']);

      expect(output.stdout).toBe('Signed out.\n');
      expect(await storedSessions()).toHaveLength(0);
      expect((await savedConfig()).sessionToken).toBeUndefined();
    });

    it('says so when not signed in', async () => {
      const { output } = await ev(['logout']);

      expect(output.stdout).toBe('Not signed in.\n');
      expect(output.exitCode).toBeUndefined();
    });
  });
});
