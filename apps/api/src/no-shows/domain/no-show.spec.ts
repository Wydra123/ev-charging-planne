import { describe, expect, it } from 'vitest';

import { blockAfterNoShows, noShowStarts } from './no-show';

const NOW = new Date('2027-01-10T19:20:00.000Z');

describe('noShowStarts', () => {
  it('takes starts whose check-in closed, from the last two hours before that', () => {
    expect(noShowStarts(NOW)).toEqual({
      from: new Date('2027-01-10T17:05:00.000Z'),
      before: new Date('2027-01-10T19:05:00.000Z'),
    });
  });
});

describe('blockAfterNoShows', () => {
  const days = (n: number) => new Date(NOW.getTime() - n * 24 * 60 * 60 * 1000);

  it('blocks for 7 days after the third no-show within 30 days', () => {
    expect(blockAfterNoShows([days(29), days(10), days(0)], NOW)).toEqual(
      new Date('2027-01-17T19:20:00.000Z'),
    );
  });

  it('does not block for two, nor for no-shows older than 30 days', () => {
    expect(blockAfterNoShows([days(10), days(0)], NOW)).toBeNull();
    expect(blockAfterNoShows([days(31), days(40), days(0), days(1)], NOW)).toBeNull();
    expect(blockAfterNoShows([], NOW)).toBeNull();
  });
});
