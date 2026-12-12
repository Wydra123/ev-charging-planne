import { NO_SHOW_PERIOD_DAYS } from '@ev/shared';
import { Injectable } from '@nestjs/common';

import { ActivityLog } from '../activity/activity-log';
import { Clock } from '../common/clock';
import { blockAfterNoShows, noShowStarts } from './domain/no-show';
import { NoShowsRepository } from './no-shows.repository';

const DAY_MS = 24 * 60 * 60 * 1000;

/** What one run did. */
export interface NoShowRun {
  /** Reservations marked as no-shows. */
  marked: number;
  /** Users whose new reservations got blocked (D-198). */
  blocked: number;
}

/** Marks no-shows and blocks repeat offenders (D-149, D-198). */
@Injectable()
export class NoShowsService {
  constructor(
    private readonly repository: NoShowsRepository,
    private readonly clock: Clock,
    private readonly activity: ActivityLog,
  ) {}

  /**
   * Marks reservations whose check-in has closed without a confirmed arrival as NO_SHOW, then
   * blocks for 7 days the users this gives 3 no-shows within 30 days.
   */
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
