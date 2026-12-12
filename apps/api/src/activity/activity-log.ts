import type { ActivityAction, ActivityDetails, ActivitySource } from '@ev/shared';
import { Injectable, Logger } from '@nestjs/common';

import { Clock } from '../common/clock';
import { ActivityRepository } from './activity.repository';

/** One event for the activity log; `ok` defaults to true. */
export interface ActivityRecord {
  source: ActivitySource;
  action: ActivityAction;
  ok?: boolean;
  /** The e-mail of who did it; left out for the system. */
  actor?: string | null;
  details?: ActivityDetails;
}

/** Writes the admin's activity log (D-203). */
@Injectable()
export class ActivityLog {
  private readonly logger = new Logger(ActivityLog.name);

  constructor(
    private readonly repository: ActivityRepository,
    private readonly clock: Clock,
  ) {}

  /**
   * Writes an entry, at the clock's time. Never throws: a log that cannot be written must not fail
   * or undo what it describes, so a failure only goes to the server's log.
   */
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
