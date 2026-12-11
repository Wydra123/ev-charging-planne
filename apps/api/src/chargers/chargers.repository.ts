import type { Charger } from '@ev/shared';
import { Inject, Injectable } from '@nestjs/common';
import { asc, eq } from 'drizzle-orm';

import { DRIZZLE, type Database } from '../database/database.tokens';
import { chargers } from '../database/schema';

/** Database access for chargers; rows already have the shape of the shared `Charger`. */
@Injectable()
export class ChargersRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  /** All chargers, ordered by `code` so lists are stable. */
  findAll(): Promise<Charger[]> {
    return this.db.select().from(chargers).orderBy(asc(chargers.code));
  }

  async findById(id: string): Promise<Charger | undefined> {
    const [charger] = await this.db.select().from(chargers).where(eq(chargers.id, id));
    return charger;
  }
}
