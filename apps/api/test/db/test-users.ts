import { SESSION_COOKIE_NAME } from '../../src/auth/session-cookie';
import { createSessionToken, hashSessionToken } from '../../src/auth/session-token';
import type { Database } from '../../src/database/database.tokens';
import { sessions, users } from '../../src/database/schema';

/** A user with a session, ready to be sent as a cookie or saved as the CLI's token. */
export interface SignedInUser {
  id: string;
  email: string;
  token: string;
  /** The `Cookie` header with the session. */
  cookie: string;
}

/**
 * Inserts a user and a session straight into the database: faster than signing in (no scrypt)
 * and independent of the auth endpoints, which have their own tests. The session is valid until
 * `expiresAt`, by default long after every test's clock.
 */
export async function insertSignedInUser(
  db: Database,
  email: string,
  expiresAt = new Date('2100-01-01T00:00:00Z'),
): Promise<SignedInUser> {
  const [user] = await db
    .insert(users)
    // Nobody signs in with a password in these tests, so the hash need not be a real one.
    .values({ email, firstName: email.split('@')[0] ?? email, passwordHash: 'unused' })
    .returning({ id: users.id });
  if (!user) {
    throw new Error('Insert returned no user');
  }
  const token = createSessionToken();
  await db
    .insert(sessions)
    .values({ userId: user.id, tokenHash: hashSessionToken(token), expiresAt });
  return { id: user.id, email, token, cookie: `${SESSION_COOKIE_NAME}=${token}` };
}
