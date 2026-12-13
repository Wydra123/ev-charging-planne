import type { ActivityEntry } from '@ev/shared';
import { describe, expect, it } from 'vitest';

import { activityActor, activityEvent, activityResult } from './activity-text';

function entry(values: Partial<ActivityEntry>): ActivityEntry {
  return {
    at: '2026-12-09T13:41:06.000Z',
    source: 'AUTH',
    action: 'auth.login',
    ok: true,
    actor: null,
    details: {},
    ...values,
  };
}

const REQUEST = entry({
  source: 'API',
  action: 'api.request',
  details: { method: 'POST', path: '/api/reservations', status: 409, ms: 31 },
});

describe('activityEvent', () => {
  it('words an action with its details', () => {
    expect(activityEvent(REQUEST)).toEqual({ key: 'request', values: REQUEST.details });
  });

  it('words a failed sign-in and a corrected no-show that lifted a block apart', () => {
    expect(activityEvent(entry({ ok: false }))).toMatchObject({ key: 'authLoginFailed' });
    expect(activityEvent(entry({ ok: false, details: { reason: 'blocked' } }))).toMatchObject({
      key: 'authLoginBlocked',
    });
  });

  it('says how many reservations a block cancelled, when it cancelled any', () => {
    const block = (details: ActivityEntry['details']) =>
      activityEvent(entry({ source: 'ADMIN', action: 'admin.block', details }));

    expect(block({ user: 'kasia@example.com', cancelled: 2 })).toMatchObject({
      key: 'adminBlockCancelled',
    });
    expect(block({ user: 'kasia@example.com', cancelled: 0 })).toMatchObject({ key: 'adminBlock' });
    // Logged before blocks cancelled reservations.
    expect(block({ user: 'kasia@example.com' })).toMatchObject({ key: 'adminBlock' });
    expect(
      activityEvent(
        entry({ source: 'ADMIN', action: 'admin.attended', details: { unblocked: true } }),
      ),
    ).toMatchObject({ key: 'adminAttendedUnblocked' });
  });

  it('words the e-mail sent right after booking (D-225)', () => {
    const details = { reservation: 'R-7YD2', user: 'kasia@example.com', charger: 'LDN-01' };

    expect(activityEvent(entry({ source: 'MAIL', action: 'mail.booked', details }))).toEqual({
      key: 'mailBooked',
      values: details,
    });
  });

  it('shows an action it does not know by its name', () => {
    expect(activityEvent(entry({ action: 'auth.passkey' }))).toEqual({ raw: 'auth.passkey' });
  });
});

describe('activityResult', () => {
  it('gives a request’s status and time, coloured by the status', () => {
    expect(activityResult(REQUEST)).toEqual({ kind: 'request', status: 409, ms: 31, tone: 'warn' });
    expect(
      activityResult({ ...REQUEST, details: { ...REQUEST.details, status: 201 } }),
    ).toMatchObject({
      tone: 'ok',
    });
    expect(
      activityResult({ ...REQUEST, details: { ...REQUEST.details, status: 503 } }),
    ).toMatchObject({
      tone: 'error',
    });
  });

  it('says whether any other entry went well', () => {
    expect(activityResult(entry({}))).toEqual({ kind: 'ok' });
    expect(activityResult(entry({ ok: false }))).toEqual({ kind: 'failed' });
  });
});

describe('activityActor', () => {
  it('keeps the e-mail before „@”', () => {
    expect(activityActor(entry({ actor: 'kasia.demo@example.com' }))).toBe('kasia.demo');
    expect(activityActor(entry({ actor: null }))).toBeNull();
  });
});
