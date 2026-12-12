import { describe, expect, it, vi } from 'vitest';

import { FixedClock } from '../common/clock';
import { ActivityLog } from './activity-log';
import type { ActivityRepository } from './activity.repository';

const AT = '2026-12-09T13:41:06.000Z';

function logWith(insert: ActivityRepository['insert']) {
  const repository = { insert: vi.fn(insert) };
  return {
    repository,
    log: new ActivityLog(repository as unknown as ActivityRepository, new FixedClock(AT)),
  };
}

describe('ActivityLog', () => {
  it('writes the entry at the clock’s time, as done by the system unless told who', async () => {
    const { log, repository } = logWith(() => Promise.resolve());

    await log.record({ source: 'CRON', action: 'cron.reminders', details: { sent: 3, failed: 0 } });

    expect(repository.insert).toHaveBeenCalledWith({
      at: new Date(AT),
      source: 'CRON',
      action: 'cron.reminders',
      ok: true,
      actor: null,
      details: { sent: 3, failed: 0 },
    });
  });

  it('never fails what it describes when the entry cannot be written', async () => {
    const { log } = logWith(() => Promise.reject(new Error('connection lost')));

    await expect(
      log.record({ source: 'AUTH', action: 'auth.login', ok: false, actor: 'a@example.com' }),
    ).resolves.toBeUndefined();
  });
});
