import { createHash, randomBytes } from 'node:crypto';

/** 32 random bytes: a session token cannot be guessed. */
const TOKEN_BYTES = 32;

/** A new session token for the cookie, base64url so it needs no escaping in a header. */
export function createSessionToken(): string {
  return randomBytes(TOKEN_BYTES).toString('base64url');
}

/**
 * What the database stores instead of the token (D-143): someone who reads the `sessions` table
 * still cannot sign in. A fast hash is enough because the token is random, not a password.
 */
export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
