import type { ActivityAction, ActivityDetails, ActivitySource } from '@ev/shared';
import { Injectable, Logger } from '@nestjs/common';

import { Clock } from '../common/clock';
import { ActivityRepository } from './activity.repository';

export interface ActivityRecord {
  source: ActivitySource;
  action: ActivityAction;
  ok?: boolean;
  actor?: string | null;
  details?: ActivityDetails;
}

@Injectable()
export class ActivityLog {
  private readonly logger = new Logger(ActivityLog.name);

  constructor(
    private readonly repository: ActivityRepository,
    private readonly clock: Clock,
  ) {}

  async record(entry: ActivityRecord): Promise<void> {
    try {
      await this.repository.insert({
        at: this.clock.now(),
        source: entry.source,
        action: entry.action,
        ok: entry.ok ?? true,
        actor: entry.actor ?? null,
        details: entry.details ?? {},
      });
    } catch (error) {
      this.logger.warn(
        `Activity ${entry.action} not logged: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}
