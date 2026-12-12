import type { ActivityAction, ActivitySource } from '@ev/shared';
import { Inject, Injectable } from '@nestjs/common';
import { and, count, desc, eq, gte } from 'drizzle-orm';

import { DRIZZLE, type Database } from '../database/database.tokens';
import { auditLog } from '../database/schema';

export type NewActivity = typeof auditLog.$inferInsert;
export type ActivityRow = typeof auditLog.$inferSelect;

/** Database access for the activity log (D-203). */
@Injectable()
export class ActivityRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async insert(entry: NewActivity): Promise<void> {
    await this.db.insert(auditLog).values(entry);
  }

  /** The latest `limit` entries, of one source or of all, newest first. */
  findLatest(limit: number, source?: ActivitySource): Promise<ActivityRow[]> {
    return this.db
      .select()
      .from(auditLog)
      .where(source ? eq(auditLog.source, source) : undefined)
      .orderBy(desc(auditLog.at))
      .limit(limit);
  }

  /** The latest entry of `action`, e.g. the latest run of a job. */
  async findLatestOf(action: ActivityAction): Promise<ActivityRow | undefined> {
    const [row] = await this.db
      .select()
      .from(auditLog)
      .where(eq(auditLog.action, action))
      .orderBy(desc(auditLog.at))
      .limit(1);
    return row;
  }

  /** How many entries of `source` since `since`, apart by whether they went well. */
  async countSince(source: ActivitySource, since: Date): Promise<{ ok: number; failed: number }> {
    const rows = await this.db
      .select({ ok: auditLog.ok, count: count() })
      .from(auditLog)
      .where(and(eq(auditLog.source, source), gte(auditLog.at, since)))
      .groupBy(auditLog.ok);
    return {
      ok: rows.find((row) => row.ok)?.count ?? 0,
      failed: rows.find((row) => !row.ok)?.count ?? 0,
    };
  }
}
