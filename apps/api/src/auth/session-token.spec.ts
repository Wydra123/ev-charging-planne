import { describe, expect, it } from 'vitest';

import { createSessionToken, hashSessionToken } from './session-token';

describe('createSessionToken', () => {
  it('makes a new 32-byte base64url token every time', () => {
    const token = createSessionToken();

    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(createSessionToken()).not.toBe(token);
  });
});

describe('hashSessionToken', () => {
  it('is the SHA-256 of the token, so the same token finds the same session', () => {
    // echo -n "token" | sha256sum
    expect(hashSessionToken('token')).toBe(
      '3c469e9d6c5875d37a43f353d4f88e61fcf812c66eee3457465a40b0da4153e0',
    );
  });
});
