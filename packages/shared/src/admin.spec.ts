import { describe, expect, it } from 'vitest';

import { ActivityQuerySchema, MAX_ACTIVITY_ENTRIES } from './admin';

describe('ActivityQuerySchema', () => {
  it('asks for the latest 50 entries of every source by default', () => {
    expect(ActivityQuerySchema.parse({})).toEqual({ limit: 50 });
  });

  it('reads the limit from a query string', () => {
    expect(ActivityQuerySchema.parse({ source: 'MAIL', limit: '10' })).toEqual({
      source: 'MAIL',
      limit: 10,
    });
  });

  it.each([0, MAX_ACTIVITY_ENTRIES + 1, 2.5])('rejects a limit of %s', (limit) => {
    expect(ActivityQuerySchema.safeParse({ limit }).success).toBe(false);
  });

  it('rejects a source the log does not have', () => {
    expect(ActivityQuerySchema.safeParse({ source: 'SMS' }).success).toBe(false);
  });
});
