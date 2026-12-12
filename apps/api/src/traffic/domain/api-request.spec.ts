import { describe, expect, it } from 'vitest';

import { hourStart } from './api-request';

describe('hourStart', () => {
  it('is the start of the UTC hour', () => {
    expect(hourStart(new Date('2027-01-10T08:59:59.999Z'))).toEqual(
      new Date('2027-01-10T08:00:00.000Z'),
    );
  });
});
