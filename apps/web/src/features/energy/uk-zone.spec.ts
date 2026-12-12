import { describe, expect, it } from 'vitest';

import { differsFromUk, ukZoneName, zoneName } from './uk-zone';

const WINTER = '2026-12-10T03:00:00Z';
const SUMMER = '2026-07-01T12:30:00Z';

describe('ukZoneName', () => {
  it('names the winter time GMT and the summer time BST', () => {
    expect(ukZoneName('2026-12-09T13:40:00Z')).toBe('GMT');
    expect(ukZoneName(SUMMER)).toBe('BST');
  });

  it('switches at 01:00 UTC on the last Sunday of March', () => {
    expect(ukZoneName('2026-03-29T00:59:00Z')).toBe('GMT');
    expect(ukZoneName('2026-03-29T01:00:00Z')).toBe('BST');
  });
});

describe('zoneName', () => {
  it('names other zones the way UK timetables do', () => {
    expect(zoneName(WINTER, 'Europe/Warsaw')).toBe('CET');
    expect(zoneName(WINTER, 'America/New_York')).toBe('GMT-5');
  });
});

describe('differsFromUk', () => {
  it('is false for a visitor in the UK', () => {
    expect(differsFromUk([WINTER, SUMMER], 'Europe/London')).toBe(false);
  });

  it('is true for a visitor whose clock is an hour ahead', () => {
    expect(differsFromUk([WINTER], 'Europe/Warsaw')).toBe(true);
  });

  it('follows the clock, not the name: UTC is UK time in winter but not in summer', () => {
    expect(differsFromUk([WINTER], 'UTC')).toBe(false);
    expect(differsFromUk([SUMMER], 'UTC')).toBe(true);
    expect(differsFromUk([WINTER, SUMMER], 'UTC')).toBe(true);
  });
});
