import type { Charger } from '@ev/shared';
import { Inject, Injectable } from '@nestjs/common';
import { asc, eq } from 'drizzle-orm';

import { DRIZZLE, type Database } from '../database/database.tokens';
import { chargers } from '../database/schema';

// The columns of the shared `Charger`: all but the code secret, which never leaves the API (D-197).
const CHARGER_COLUMNS = {
  id: chargers.id,
  code: chargers.code,
  name: chargers.name,
  city: chargers.city,
  address: chargers.address,
  lat: chargers.lat,
  lng: chargers.lng,
  powerKw: chargers.powerKw,
};

/** Database access for chargers, in the shape of the shared `Charger`. */
@Injectable()
export class ChargersRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  /** All chargers, ordered by `code` so lists are stable. */
  findAll(): Promise<Charger[]> {
    return this.db.select(CHARGER_COLUMNS).from(chargers).orderBy(asc(chargers.code));
  }

  /** The charger's code and the key of its screen's arrival code (D-197), for the demo screen. */
  async findScreenKey(id: string): Promise<{ code: string; codeSecret: string } | undefined> {
    const [charger] = await this.db
      .select({ code: chargers.code, codeSecret: chargers.codeSecret })
      .from(chargers)
      .where(eq(chargers.id, id));
    return charger;
  }

  async findById(id: string): Promise<Charger | undefined> {
    const [charger] = await this.db
      .select(CHARGER_COLUMNS)
      .from(chargers)
      .where(eq(chargers.id, id));
    return charger;
  }
}
