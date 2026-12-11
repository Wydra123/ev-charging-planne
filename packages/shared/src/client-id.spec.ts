import { describe, expect, it } from 'vitest';

import { ClientIdSchema } from './client-id';

describe('ClientIdSchema', () => {
  it.each(['3c9f2d1a-7b4e-4c8a-9e6f-1a2b3c4d5e6f', '3C9F2D1A-7B4E-4C8A-9E6F-1A2B3C4D5E6F'])(
    'accepts the UUID v4 %s',
    (value) => {
      expect(ClientIdSchema.safeParse(value).success).toBe(true);
    },
  );

  it.each([
    ['a UUID v1', '6ba7b810-9dad-11d1-80b4-00c04fd430c8'],
    ['a UUID v7', '0190a6e0-7b4e-7c8a-9e6f-1a2b3c4d5e6f'],
    ['text', 'abc'],
    ['an empty string', ''],
  ])('rejects %s', (_case, value) => {
    expect(ClientIdSchema.safeParse(value).success).toBe(false);
  });
});
