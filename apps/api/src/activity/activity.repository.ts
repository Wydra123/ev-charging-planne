import type { ActivityAction, ActivitySource } from '@ev/shared';
import { Inject, Injectable } from '@nestjs/common';
import { and, count, desc, eq, gte } from 'drizzle-orm';

import { DRIZZLE, type Database } from '../database/database.tokens';
import { auditLog } from '../database/schema';

export type NewActivity = typeof auditLog.$inferInsert;
export type ActivityRow = typeof auditLog.$inferSelect;

@Injectable()
export class ActivityRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async insert(entry: NewActivity): Promise<void> {
    await this.db.insert(auditLog).values(entry);
  }

  findLatest(limit: number, source?: ActivitySource): Promise<ActivityRow[]> {
    return this.db
      .select()
      .from(auditLog)
      .where(source ? eq(auditLog.source, source) : undefined)
      .orderBy(desc(auditLog.at))
      .limit(limit);
  }

  async findLatestOf(action: ActivityAction): Promise<ActivityRow | undefined> {
    const [row] = await this.db
      .select()
      .from(auditLog)
      .where(eq(auditLog.action, action))
      .orderBy(desc(auditLog.at))
      .limit(1);
    return row;
  }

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
