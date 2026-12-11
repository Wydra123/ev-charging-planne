import type { Reservation } from '@ev/shared';
import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, gt, lt, sql } from 'drizzle-orm';

import { DRIZZLE, type Database } from '../database/database.tokens';
import { chargers, reservations } from '../database/schema';
import type { ConflictingRange } from './slot-taken.error';

export type ReservationRow = typeof reservations.$inferSelect;

/** A reservation with the summary of its charger, as listed to its client. */
export interface ReservationWithCharger {
  reservation: ReservationRow;
  charger: Reservation['charger'];
}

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

  /**
   * All reservations of a client — upcoming, past and cancelled — by start, then by creation
   * (a cancelled and a new reservation can share a start).
   */
  findByClient(clientId: string): Promise<ReservationWithCharger[]> {
    return this.db
      .select({
        reservation: reservations,
        charger: { id: chargers.id, code: chargers.code, name: chargers.name, city: chargers.city },
      })
      .from(reservations)
      .innerJoin(chargers, eq(reservations.chargerId, chargers.id))
      .where(eq(reservations.clientId, clientId))
      .orderBy(asc(reservations.startAt), asc(reservations.createdAt));
  }

  /**
   * Cancels an ACTIVE reservation of the client that has not started yet (D-23). One conditional
   * UPDATE, so a concurrent cancel or start cannot slip between a check and the write.
   * @returns whether a reservation was cancelled.
   */
  async cancel(id: string, clientId: string, now: Date): Promise<boolean> {
    const cancelled = await this.db
      .update(reservations)
      .set({ status: 'CANCELLED', cancelledAt: now })
      .where(
        and(
          eq(reservations.id, id),
          eq(reservations.clientId, clientId),
          eq(reservations.status, 'ACTIVE'),
          gt(reservations.startAt, now),
        ),
      )
      .returning({ id: reservations.id });
    return cancelled.length > 0;
  }

  /** A reservation by id, only if it belongs to the client. */
  async findOwn(id: string, clientId: string): Promise<ReservationRow | undefined> {
    const [row] = await this.db
      .select()
      .from(reservations)
      .where(and(eq(reservations.id, id), eq(reservations.clientId, clientId)));
    return row;
  }

  /**
   * ACTIVE reservations of the charger overlapping `[from, to)`, whole (not clipped), by start.
   * Only the time and whether it is `clientId`'s own: nothing about other clients (D-25).
   */
  async findBookings(
    chargerId: string,
    from: Date,
    to: Date,
    clientId: string | undefined,
  ): Promise<{ start: Date; end: Date; mine: boolean }[]> {
    return this.db
      .select({
        start: reservations.startAt,
        end: reservations.endAt,
        mine:
          clientId === undefined
            ? sql<boolean>`false`
            : sql<boolean>`${reservations.clientId} = ${clientId}`,
      })
      .from(reservations)
      .where(
        and(
          eq(reservations.chargerId, chargerId),
          eq(reservations.status, 'ACTIVE'),
          lt(reservations.startAt, to),
          gt(reservations.endAt, from),
        ),
      )
      .orderBy(asc(reservations.startAt));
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
