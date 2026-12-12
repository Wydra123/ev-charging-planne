import { describe, expect, it } from 'vitest';

import { clearedSessionCookie, readCookie, sessionCookie } from './session-cookie';

describe('readCookie', () => {
  it.each([
    ['the only cookie', 'ev_session=abc', 'abc'],
    ['one of several', 'theme=dark; ev_session=abc; lang=pl', 'abc'],
    ['without spaces', 'theme=dark;ev_session=abc', 'abc'],
    ['a value with "="', 'ev_session=a=b', 'a=b'],
  ])('reads %s', (_case, header, expected) => {
    expect(readCookie(header, 'ev_session')).toBe(expected);
  });

  it.each([
    ['no header', undefined],
    ['another cookie', 'theme=dark'],
    ['a name that only starts the same', 'ev_session_old=abc'],
    ['an empty value', 'ev_session='],
    ['a pair without "="', 'ev_session'],
  ])('gives undefined for %s', (_case, header) => {
    expect(readCookie(header, 'ev_session')).toBeUndefined();
  });

  it('takes the first of repeated cookies', () => {
    expect(readCookie('ev_session=first; ev_session=second', 'ev_session')).toBe('first');
  });
});

describe('sessionCookie', () => {
  const expiresAt = new Date('2027-02-09T08:00:00Z');

  it('sets an HttpOnly, SameSite=Lax cookie for the whole API until the session expires', () => {
    expect(sessionCookie('abc', expiresAt, true)).toBe(
      'ev_session=abc; Path=/; Expires=Tue, 09 Feb 2027 08:00:00 GMT; HttpOnly; SameSite=Lax; Secure',
    );
  });

  it('leaves out Secure for local http', () => {
    expect(sessionCookie('abc', expiresAt, false)).not.toContain('Secure');
  });
});

describe('clearedSessionCookie', () => {
  it('empties the cookie with an expiry in the past', () => {
    expect(clearedSessionCookie(true)).toBe(
      'ev_session=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; SameSite=Lax; Secure',
    );
  });
});
