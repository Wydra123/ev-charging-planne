import { describe, expect, it } from 'vitest';

import { ActivityEntrySchema } from './activity';

const entry = {
  at: '2026-12-09T13:41:06.000Z',
  source: 'AUTH',
  action: 'auth.login',
  ok: false,
  actor: 'piotr.n@example.com',
  details: {},
};

describe('ActivityEntrySchema', () => {
  it('accepts an entry with plain details', () => {
    const withDetails = { ...entry, details: { reservation: 'R-7Q4K', sent: 3, cached: true } };

    expect(ActivityEntrySchema.parse(withDetails)).toEqual(withDetails);
  });

  it('accepts an action it does not know, from a newer API', () => {
    expect(ActivityEntrySchema.safeParse({ ...entry, action: 'admin.somethingNew' }).success).toBe(
      true,
    );
  });

  it('rejects an unknown source and nested details', () => {
    expect(ActivityEntrySchema.safeParse({ ...entry, source: 'FTP' }).success).toBe(false);
    expect(ActivityEntrySchema.safeParse({ ...entry, details: { user: { id: 1 } } }).success).toBe(
      false,
    );
  });
});
