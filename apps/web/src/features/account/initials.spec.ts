import { describe, expect, it } from 'vitest';

import { initials } from './initials';

describe('initials', () => {
  it('takes the first letters of the first and last name', () => {
    expect(initials({ firstName: 'Kasia', lastName: 'Dąbrowska' })).toBe('KD');
  });

  it('makes do with the first name when there is no last name', () => {
    expect(initials({ firstName: 'ola', lastName: null })).toBe('O');
  });

  it('keeps a letter outside the basic plane whole', () => {
    expect(initials({ firstName: '𝒜da', lastName: ' żak' })).toBe('𝒜Ż');
  });
});
