import { describe, expect, it } from 'vitest';

import { createFormat } from '@/i18n/format';

import { adminTime } from './admin-time';

const format = createFormat('pl');

describe('adminTime', () => {
  it('gives only the UTC time on the same day', () => {
    expect(adminTime(format, '2026-12-09T13:30:00.000Z', '2026-12-09T13:41:00.000Z')).toBe('13:30');
  });

  it('adds the day on another day', () => {
    expect(adminTime(format, '2026-12-08T18:40:00.000Z', '2026-12-09T13:41:00.000Z')).toBe(
      '8.12 18:40',
    );
  });
});
