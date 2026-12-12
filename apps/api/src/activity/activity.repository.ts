import { Inject, Injectable } from '@nestjs/common';

import { DRIZZLE, type Database } from '../database/database.tokens';
import { auditLog } from '../database/schema';

export type NewActivity = typeof auditLog.$inferInsert;

/** Database access for the activity log (D-203). */
@Injectable()
export class ActivityRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async insert(entry: NewActivity): Promise<void> {
    await this.db.insert(auditLog).values(entry);
  }
}
