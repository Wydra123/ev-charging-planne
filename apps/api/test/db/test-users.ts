import { SESSION_COOKIE_NAME } from '../../src/auth/session-cookie';
import { createSessionToken, hashSessionToken } from '../../src/auth/session-token';
import type { Database } from '../../src/database/database.tokens';
import { sessions, users } from '../../src/database/schema';

export interface SignedInUser {
  id: string;
  email: string;
  token: string;
  cookie: string;
}

export async function insertSignedInUser(
  db: Database,
  email: string,
  expiresAt = new Date('2100-01-01T00:00:00Z'),
): Promise<SignedInUser> {
  const [user] = await db
    .insert(users)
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
