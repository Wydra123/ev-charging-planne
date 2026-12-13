import type { Charger } from '@ev/shared';
import { Inject, Injectable } from '@nestjs/common';
import { asc, eq } from 'drizzle-orm';

import { DRIZZLE, type Database } from '../database/database.tokens';
import { chargers } from '../database/schema';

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

@Injectable()
export class ChargersRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  findAll(): Promise<Charger[]> {
    return this.db.select(CHARGER_COLUMNS).from(chargers).orderBy(asc(chargers.code));
  }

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
