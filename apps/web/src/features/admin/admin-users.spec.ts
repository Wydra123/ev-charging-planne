import { describe, expect, it } from 'vitest';

import { USERS } from '@/test/admin';

import {
  ADMIN_USER_TABS,
  avatarColor,
  filterUsers,
  inUserTab,
  isBlocked,
  lastActiveDay,
  noShowShare,
} from './admin-users';

const NOW = Date.parse('2026-12-09T13:41:07Z');

function user(email: string) {
  const found = USERS.find((each) => each.email === email);
  if (!found) {
    throw new Error(`No fixture ${email}`);
  }
  return found;
}

describe('isBlocked', () => {
  it('counts a block by an admin and one after no-shows until it ends', () => {
    expect(isBlocked(user('piotr@example.com'), NOW)).toBe(true);
    const tomek = user('tomek@example.com');
    expect(isBlocked(tomek, NOW)).toBe(true);
    expect(isBlocked(tomek, Date.parse('2026-12-16T10:15:00Z'))).toBe(false);
    expect(isBlocked(user('ola@example.com'), NOW)).toBe(false);
  });
});

describe('inUserTab', () => {
  it('splits the accounts into the design’s tabs', () => {
    expect(
      ADMIN_USER_TABS.map((tab) => USERS.filter((each) => inUserTab(tab, each, NOW)).length),
    ).toEqual([6, 1, 2, 2]);
  });
});

describe('filterUsers', () => {
  it('finds an account by name or e-mail in any case', () => {
    expect(filterUsers(USERS, ' ZIELIŃSKA ').map((each) => each.email)).toEqual([
      'ola@example.com',
    ]);
    expect(filterUsers(USERS, 'anna.admin@')).toHaveLength(1);
    expect(filterUsers(USERS, '')).toHaveLength(6);
  });
});

describe('noShowShare', () => {
  it('gives the share of no-shows, or nothing without reservations', () => {
    expect(noShowShare(user('tomek@example.com'))).toEqual({ percent: 50 });
    expect(noShowShare(user('anna.admin@example.com'))).toBeNull();
  });
});

describe('lastActiveDay', () => {
  it('names today and yesterday on the UK calendar', () => {
    expect(lastActiveDay('2026-12-09T00:30:00Z', NOW)).toBe('today');
    expect(lastActiveDay('2026-12-08T23:59:00Z', NOW)).toBe('yesterday');
    expect(lastActiveDay('2026-12-07T18:00:00Z', NOW)).toBe('earlier');
  });
});

describe('avatarColor', () => {
  it('keeps the colour of an account', () => {
    const id = user('ola@example.com').id;
    expect(avatarColor(id)).toBe(avatarColor(id));
    expect(avatarColor(id)).toMatch(/^#[0-9A-F]{6}$/);
  });
});
