import { NO_SHOW_PERIOD_DAYS } from '@ev/shared';
import { Injectable } from '@nestjs/common';

import { ActivityLog } from '../activity/activity-log';
import { Clock } from '../common/clock';
import { blockAfterNoShows, noShowStarts } from './domain/no-show';
import { NoShowsRepository } from './no-shows.repository';

const DAY_MS = 24 * 60 * 60 * 1000;

export interface NoShowRun {
  marked: number;
  blocked: number;
}

@Injectable()
export class NoShowsService {
  constructor(
    private readonly repository: NoShowsRepository,
    private readonly clock: Clock,
    private readonly activity: ActivityLog,
  ) {}

  async run(): Promise<NoShowRun> {
    const now = this.clock.now();
    const { from, before } = noShowStarts(now);
    const marked = await this.repository.markNoShows(from, before);
    const users = [...new Set(marked)];

    const since = new Date(now.getTime() - NO_SHOW_PERIOD_DAYS * DAY_MS);
    const recent = await this.repository.findRecentNoShows(users, since);
    let blocked = 0;
    for (const [userId, starts] of recent) {
      const until = blockAfterNoShows(starts, now);
      if (until) {
        await this.repository.blockUntil(userId, until);
        blocked += 1;
      }
    }
    const run = { marked: marked.length, blocked };
    await this.activity.record({ source: 'CRON', action: 'cron.noShows', details: { ...run } });
    return run;
  }
}
