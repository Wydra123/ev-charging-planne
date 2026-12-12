import { describe, expect, it } from 'vitest';

import { ukZoneName } from './uk-zone';

describe('ukZoneName', () => {
  it('names the winter time GMT and the summer time BST', () => {
    expect(ukZoneName('2026-12-09T13:40:00Z')).toBe('GMT');
    expect(ukZoneName('2026-07-01T12:30:00Z')).toBe('BST');
  });

  it('switches at 01:00 UTC on the last Sunday of March', () => {
    expect(ukZoneName('2026-03-29T00:59:00Z')).toBe('GMT');
    expect(ukZoneName('2026-03-29T01:00:00Z')).toBe('BST');
  });
});
