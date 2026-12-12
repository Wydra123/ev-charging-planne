import { randomBytes, scrypt, type ScryptOptions, timingSafeEqual } from 'node:crypto';

/**
 * scrypt cost: N = 2^15, r = 8, p = 1 takes about 32 MiB and 50–100 ms per hash (D-151) — slow
 * enough to make guessing expensive, light enough for a small server. The parameters are stored
 * with each hash, so they can be raised later without breaking existing passwords.
 */
const PARAMS = { N: 2 ** 15, r: 8, p: 1 };
const SALT_BYTES = 16;
const KEY_BYTES = 64;
const PREFIX = 'scrypt';

function derive(
  password: string,
  salt: Buffer,
  params: typeof PARAMS,
  keyBytes: number,
): Promise<Buffer> {
  // Node refuses to use more than 32 MiB by default; scrypt needs 128 × N × r bytes.
  const options: ScryptOptions = { ...params, maxmem: 2 * 128 * params.N * params.r };
  return new Promise((resolve, reject) => {
    scrypt(password, salt, keyBytes, options, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

/** A new hash of `password` with a random salt: `scrypt$N$r$p$<salt>$<hash>` (base64). */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const key = await derive(password, salt, PARAMS, KEY_BYTES);
  return [
    PREFIX,
    PARAMS.N,
    PARAMS.r,
    PARAMS.p,
    salt.toString('base64'),
    key.toString('base64'),
  ].join('$');
}

/**
 * Whether `password` matches `stored`, a hash from {@link hashPassword} (with any parameters).
 * Compares in constant time.
 *
 * @throws Error when `stored` is not such a hash: a corrupt row, not a wrong password.
 */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split('$');
  const [prefix, n, r, p, salt, key] = parts;
  const params = { N: Number(n), r: Number(r), p: Number(p) };
  if (
    parts.length !== 6 ||
    prefix !== PREFIX ||
    !Object.values(params).every((value) => Number.isInteger(value) && value > 0) ||
    !salt ||
    !key
  ) {
    throw new Error('Stored password hash has an unknown format.');
  }
  const expected = Buffer.from(key, 'base64');
  const actual = await derive(password, Buffer.from(salt, 'base64'), params, expected.length);
  return timingSafeEqual(actual, expected);
}
