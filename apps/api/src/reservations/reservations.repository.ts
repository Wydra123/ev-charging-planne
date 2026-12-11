import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, gt, lt } from 'drizzle-orm';

import { DRIZZLE, type Database } from '../database/database.tokens';
import { reservations } from '../database/schema';
import type { ConflictingRange } from './slot-taken.error';

export type ReservationRow = typeof reservations.$inferSelect;

export interface NewReservation {
  chargerId: string;
  clientId: string;
  start: Date;
  end: Date;
  createdAt: Date;
}

@Injectable()
export class ReservationsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  /**
   * Saves an ACTIVE reservation. Fails with `23P01` when it overlaps another ACTIVE reservation of
   * the same charger: the database decides, so concurrent requests cannot both succeed (D-22).
   */
  async insert(reservation: NewReservation): Promise<ReservationRow> {
    const [row] = await this.db
      .insert(reservations)
      .values({
        chargerId: reservation.chargerId,
        clientId: reservation.clientId,
        startAt: reservation.start,
        endAt: reservation.end,
        createdAt: reservation.createdAt,
      })
      .returning();
    // INSERT … RETURNING of one row returns exactly one row or throws.
    if (!row) {
      throw new Error('Insert returned no row');
    }
    return row;
  }

  /** The earliest ACTIVE reservation of the charger overlapping `[start, end)` (D-20). */
  async findActiveOverlap(
    chargerId: string,
    start: Date,
    end: Date,
  ): Promise<ConflictingRange | undefined> {
    const [conflict] = await this.db
      .select({ start: reservations.startAt, end: reservations.endAt })
      .from(reservations)
      .where(
        and(
          eq(reservations.chargerId, chargerId),
          eq(reservations.status, 'ACTIVE'),
          lt(reservations.startAt, end),
          gt(reservations.endAt, start),
        ),
      )
      .orderBy(asc(reservations.startAt))
      .limit(1);
    return conflict;
  }
}
