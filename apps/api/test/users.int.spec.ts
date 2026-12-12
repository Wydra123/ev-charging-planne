import { eq } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { hashPassword } from '../src/auth/password';
import { sessions, users } from '../src/database/schema';
import { connectTestDatabase, resetDatabase } from './db/test-database';

/** Name of the constraint a failed query broke; Drizzle keeps the `pg` error in `cause`. */
async function violatedConstraint(query: Promise<unknown>): Promise<string | undefined> {
  try {
    await query;
  } catch (error) {
    for (let current: unknown = error; current instanceof Error; current = current.cause) {
      if ('constraint' in current && typeof current.constraint === 'string') {
        return current.constraint;
      }
    }
    throw error;
  }
  return undefined;
}

describe('users and sessions tables (D-143, D-151)', () => {
  const { db, close } = connectTestDatabase();
  let passwordHash: string;

  const insertUser = (values: Partial<typeof users.$inferInsert> = {}) =>
    db
      .insert(users)
      .values({ email: 'kasia@example.com', firstName: 'Kasia', passwordHash, ...values })
      .returning();

  const insertSession = (userId: string, tokenHash = 'a'.repeat(64)) =>
    db
      .insert(sessions)
      .values({ userId, tokenHash, expiresAt: new Date('2027-01-10T08:00:00Z') })
      .returning();

  beforeEach(async () => {
    await resetDatabase(db);
    passwordHash ??= await hashPassword('Charge#2026');
  });

  afterAll(async () => {
    await close();
  });

  it('gives a new user the defaults of D-147 and D-148', async () => {
    const [user] = await insertUser();

    expect(user).toMatchObject({
      lastName: null,
      phone: null,
      role: 'USER',
      theme: 'classic',
      colorMode: 'system',
      isDemo: false,
    });
  });

  it('rejects a second account with the same e-mail', async () => {
    await insertUser();

    expect(await violatedConstraint(insertUser({ firstName: 'Other' }))).toBe('users_email_unique');
  });

  // Together with UNIQUE this makes the e-mail unique regardless of case, even for manual SQL.
  it('rejects an e-mail that is not lowercase', async () => {
    expect(await violatedConstraint(insertUser({ email: 'Kasia@example.com' }))).toBe(
      'users_email_lowercase',
    );
  });

  it.each([
    ['role', { role: 'OWNER' }, 'users_role_valid'],
    ['theme', { theme: 'neon' }, 'users_theme_valid'],
    ['colour mode', { colorMode: 'sepia' }, 'users_color_mode_valid'],
  ] as const)('rejects an unknown %s', async (_field, values, constraint) => {
    // The values are outside the TypeScript types on purpose: the database must refuse them too.
    expect(
      await violatedConstraint(insertUser(values as unknown as Partial<typeof users.$inferInsert>)),
    ).toBe(constraint);
  });

  it('rejects a token hash used by another session', async () => {
    const [user] = await insertUser();
    const userId = user?.id ?? '';
    await insertSession(userId);

    expect(await violatedConstraint(insertSession(userId))).toBe('sessions_token_hash_unique');
  });

  it('deletes the sessions of a deleted user', async () => {
    const [user] = await insertUser();
    const userId = user?.id ?? '';
    await insertSession(userId, 'a'.repeat(64));
    await insertSession(userId, 'b'.repeat(64));

    await db.delete(users).where(eq(users.id, userId));

    expect(await db.select().from(sessions)).toEqual([]);
  });
});
