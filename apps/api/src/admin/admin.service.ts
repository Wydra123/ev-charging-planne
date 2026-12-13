import {
  type ActivityEntry,
  type ActivityList,
  type ActivityQuery,
  type AdminOverview,
  type JobRun,
  MAIL_DAILY_LIMIT,
} from '@ev/shared';
import { Injectable } from '@nestjs/common';

import { ActivityRepository, type ActivityRow } from '../activity/activity.repository';
import { APP_VERSION } from '../common/app-version';
import { Clock } from '../common/clock';
import { ukDayRanges } from '../energy/domain/uk-day-ranges';
import { EnergyService } from '../energy/energy.service';
import { Mailer } from '../mail/mailer';
import { TrafficRecorder } from '../traffic/traffic-recorder';
import { TrafficRepository } from '../traffic/traffic.repository';
import { AdminOverviewRepository } from './admin-overview.repository';
import { activityFeed } from './domain/activity-feed';
import { trafficDay, trafficDayStart } from './domain/traffic-day';

@Injectable()
export class AdminService {
  private readonly startedAt: Date;

  constructor(
    private readonly repository: AdminOverviewRepository,
    private readonly traffic: TrafficRepository,
    private readonly recorder: TrafficRecorder,
    private readonly activityLog: ActivityRepository,
    private readonly mailer: Mailer,
    private readonly energy: EnergyService,
    private readonly clock: Clock,
  ) {
    this.startedAt = clock.now();
  }

  async overview(): Promise<AdminOverview> {
    const now = this.clock.now();
    await this.recorder.flush();
    const [today] = ukDayRanges(now);
    if (!today) {
      throw new Error('No UK day for the overview');
    }
    const [hours, database, reservationsToday, mail, reminders, noShows] = await Promise.all([
      this.traffic.findSince(trafficDayStart(now)),
      this.repository.databaseStats(),
      this.repository.reservationsStarting(today.start, today.end, now),
      this.activityLog.countSince('MAIL', utcDayStart(now)),
      this.activityLog.findLatestOf('cron.reminders'),
      this.activityLog.findLatestOf('cron.noShows'),
    ]);
    const upstream = this.energy.upstreamStatus();

    return {
      generatedAt: now.toISOString(),
      traffic: trafficDay(hours, now),
      database,
      reservationsToday,
      mail: {
        delivers: this.mailer.delivers,
        sentToday: mail.ok,
        failedToday: mail.failed,
        dailyLimit: MAIL_DAILY_LIMIT,
      },
      api: { version: APP_VERSION, startedAt: this.startedAt.toISOString() },
      carbonIntensity: {
        fetchedAt: upstream.fetchedAt?.toISOString() ?? null,
        failedAt: upstream.failedAt?.toISOString() ?? null,
      },
      jobs: { reminders: jobRun(reminders), noShows: jobRun(noShows) },
    };
  }

  async activity(query: ActivityQuery): Promise<ActivityList> {
    const rows = await this.activityLog.findLatest(query.limit, query.source);
    return { entries: activityFeed(rows.map(toEntry), this.recorder.recent(), query) };
  }
}

function utcDayStart(at: Date): Date {
  return new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate()));
}

function toEntry(row: ActivityRow): ActivityEntry {
  return {
    at: row.at.toISOString(),
    source: row.source,
    action: row.action,
    ok: row.ok,
    actor: row.actor,
    details: row.details,
  };
}

function jobRun(row: ActivityRow | undefined): JobRun {
  return row ? { at: row.at.toISOString(), ok: row.ok, details: row.details } : null;
}
