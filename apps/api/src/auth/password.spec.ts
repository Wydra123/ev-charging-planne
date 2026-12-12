import { scryptSync } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import { hashPassword, verifyPassword } from './password';

const PASSWORD = 'Charge#2026';

describe('hashPassword', () => {
  it('stores the scrypt parameters, a salt and the hash, never the password', async () => {
    const stored = await hashPassword(PASSWORD);

    expect(stored).toMatch(/^scrypt\$32768\$8\$1\$[A-Za-z0-9+/=]{24}\$[A-Za-z0-9+/=]{88}$/);
    expect(stored).not.toContain(PASSWORD);
  });

  it('uses a new salt every time, so equal passwords get different hashes', async () => {
    expect(await hashPassword(PASSWORD)).not.toBe(await hashPassword(PASSWORD));
  });
});

describe('verifyPassword', () => {
  it('accepts the right password and rejects a wrong one', async () => {
    const stored = await hashPassword(PASSWORD);

    expect(await verifyPassword(PASSWORD, stored)).toBe(true);
    expect(await verifyPassword('charge#2026', stored)).toBe(false);
    expect(await verifyPassword('', stored)).toBe(false);
  });

  // The parameters travel with the hash, so raising the cost later keeps old passwords working.
  it('verifies a hash made with other parameters and key length', async () => {
    const salt = Buffer.from('fixed-salt-16byt');
    const key = scryptSync(PASSWORD, salt, 32, { N: 1024, r: 8, p: 1 });
    const stored = `scrypt$1024$8$1$${salt.toString('base64')}$${key.toString('base64')}`;

    expect(await verifyPassword(PASSWORD, stored)).toBe(true);
    expect(await verifyPassword('Other#2026', stored)).toBe(false);
  });

  it.each([
    ['plain text', PASSWORD],
    ['another algorithm', 'bcrypt$10$abc$def'],
    ['a missing part', 'scrypt$32768$8$1$c2FsdA=='],
    ['a non-numeric parameter', 'scrypt$x$8$1$c2FsdA==$a2V5'],
    ['an extra part', 'scrypt$32768$8$1$c2FsdA==$a2V5$more'],
  ])(
    'throws for %s, which is a corrupt row rather than a wrong password',
    async (_case, stored) => {
      await expect(verifyPassword(PASSWORD, stored)).rejects.toThrow(/unknown format/);
    },
  );
});
