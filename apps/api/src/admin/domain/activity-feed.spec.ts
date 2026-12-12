import type { ActivityEntry } from '@ev/shared';
import { describe, expect, it } from 'vitest';

import type { ApiRequest } from '../../traffic/domain/api-request';
import { activityFeed, requestEntry } from './activity-feed';

function stored(at: string, source: ActivityEntry['source'] = 'AUTH'): ActivityEntry {
  return { at, source, action: 'auth.login', ok: true, actor: 'kasia@example.com', details: {} };
}

function request(at: string, status = 200): ApiRequest {
  return {
    at: new Date(at),
    method: 'POST',
    path: '/api/reservations',
    status,
    durationMs: 47.6,
    actor: 'kasia@example.com',
  };
}

describe('requestEntry', () => {
  it('describes the request in the details, with a rounded response time', () => {
    expect(requestEntry(request('2027-01-10T08:41:06.000Z', 201))).toEqual({
      at: '2027-01-10T08:41:06.000Z',
      source: 'API',
      action: 'api.request',
      ok: true,
      actor: 'kasia@example.com',
      details: { method: 'POST', path: '/api/reservations', status: 201, ms: 48 },
    });
  });

  it.each([400, 409, 500])('is not ok for a %i answer', (status) => {
    expect(requestEntry(request('2027-01-10T08:41:06Z', status)).ok).toBe(false);
  });
});

describe('activityFeed', () => {
  it('merges stored entries with requests, newest first', () => {
    const feed = activityFeed(
      [stored('2027-01-10T08:40:00.000Z'), stored('2027-01-10T08:42:00.000Z')],
      [request('2027-01-10T08:41:00.000Z')],
      { limit: 50 },
    );

    expect(feed.map((entry) => [entry.at, entry.source])).toEqual([
      ['2027-01-10T08:42:00.000Z', 'AUTH'],
      ['2027-01-10T08:41:00.000Z', 'API'],
      ['2027-01-10T08:40:00.000Z', 'AUTH'],
    ]);
  });

  it('keeps only the source asked for', () => {
    const feed = activityFeed(
      [stored('2027-01-10T08:40:00.000Z', 'MAIL')],
      [request('2027-01-10T08:41:00.000Z')],
      { source: 'MAIL', limit: 50 },
    );

    expect(feed.map((entry) => entry.source)).toEqual(['MAIL']);
  });

  it('returns at most the limit, the newest ones', () => {
    const feed = activityFeed(
      [stored('2027-01-10T08:40:00.000Z')],
      [request('2027-01-10T08:43:00.000Z'), request('2027-01-10T08:42:00.000Z')],
      { limit: 2 },
    );

    expect(feed.map((entry) => entry.at)).toEqual([
      '2027-01-10T08:43:00.000Z',
      '2027-01-10T08:42:00.000Z',
    ]);
  });
});
