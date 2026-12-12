import { describe, expect, it } from 'vitest';

import { AFTER_SIGN_IN, loginPath, safeNextPath } from './next-path';

describe('safeNextPath', () => {
  it.each(['/reservations', '/reservations/new?charger=LDN-01', '/account#session'])(
    'goes back to %s, a page of the app',
    (next) => {
      expect(safeNextPath(next)).toBe(next);
    },
  );

  it.each([
    ['nothing asked for', null],
    ['an empty value', ''],
    ['another site', 'https://evil.example/reservations'],
    ['another site without a scheme', '//evil.example'],
    ['a backslash the browser reads as a slash', '/\\evil.example'],
    ['a tab the browser drops', '/\t/evil.example'],
    ['a script', 'javascript:alert(1)'],
    ['the sign-in screen itself', '/login?next=%2Faccount'],
  ])('leads to the default page for %s', (_case, next) => {
    expect(safeNextPath(next)).toBe(AFTER_SIGN_IN);
  });
});

describe('loginPath', () => {
  it('carries the page to come back to, query included', () => {
    expect(loginPath('/reservations/new?charger=LDN-01')).toBe(
      '/login?next=%2Freservations%2Fnew%3Fcharger%3DLDN-01',
    );
  });
});
