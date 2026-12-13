import { describe, expect, it } from 'vitest';

import { carbonState, jobState, mailState, okShare } from './service-states';

const NOW = '2026-12-09T13:41:00.000Z';

describe('okShare', () => {
  it('is the share of requests without a 4xx or 5xx answer', () => {
    expect(
      okShare({ hours: [], requests: 200, clientErrors: 3, serverErrors: 1, averageMs: 9 }),
    ).toBe(98);
  });

  it('is null without requests', () => {
    expect(
      okShare({ hours: [], requests: 0, clientErrors: 0, serverErrors: 0, averageMs: null }),
    ).toBeNull();
  });
});

describe('carbonState', () => {
  it('is fine after a fetch and failing when a later try failed', () => {
    expect(carbonState({ fetchedAt: '2026-12-09T13:30:00Z', failedAt: null })).toBe('ok');
    expect(
      carbonState({ fetchedAt: '2026-12-09T13:30:00Z', failedAt: '2026-12-09T13:40:00Z' }),
    ).toBe('error');
    expect(
      carbonState({ fetchedAt: '2026-12-09T13:40:00Z', failedAt: '2026-12-09T13:30:00Z' }),
    ).toBe('ok');
    expect(carbonState({ fetchedAt: null, failedAt: '2026-12-09T13:30:00Z' })).toBe('error');
  });

  it('is unknown before the first fetch', () => {
    expect(carbonState({ fetchedAt: null, failedAt: null })).toBe('unknown');
  });
});

describe('jobState', () => {
  const run = (at: string, ok = true) => ({ at, ok, details: {} });

  it('is fine after a recent run that went well', () => {
    expect(jobState(run('2026-12-09T13:30:00Z'), NOW)).toBe('ok');
  });

  it('needs attention when the job is late or never ran, and fails after a failed run', () => {
    expect(jobState(run('2026-12-09T12:40:00Z'), NOW)).toBe('warn');
    expect(jobState(null, NOW)).toBe('warn');
    expect(jobState(run('2026-12-09T13:30:00Z', false), NOW)).toBe('error');
  });
});

describe('mailState', () => {
  const mail = { delivers: true, sentToday: 37, failedToday: 0, dailyLimit: 100 };

  it('is fine well below the daily limit', () => {
    expect(mailState(mail)).toBe('ok');
  });

  it('needs attention near the limit, after a failure, or when mail only goes to the log', () => {
    expect(mailState({ ...mail, sentToday: 80 })).toBe('warn');
    expect(mailState({ ...mail, failedToday: 1 })).toBe('warn');
    expect(mailState({ ...mail, delivers: false })).toBe('warn');
  });
});
