import type { RemindLead } from '@ev/shared';
import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, gt, inArray, isNotNull, isNull, lte, sql } from 'drizzle-orm';

import { DRIZZLE, type Database } from '../database/database.tokens';
import { chargers, reservations, users } from '../database/schema';

/** A reminder claimed for sending, with what its e-mail says. */
export interface DueReminder {
  reservationId: string;
  start: Date;
  end: Date;
  remindAt: Date;
  email: string;
  firstName: string;
  charger: { code: string; name: string; city: string; powerKw: number };
}

@Injectable()
export class RemindersRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  /**
   * Claims up to `limit` due reminders by marking them sent at `now`, and returns them (D-192).
   * Due: an active reservation that has not started, whose reminder time has come and was not
   * sent, of an account with reminders on that is not the shared demo one. Rows another run has
   * locked are skipped, so parallel runs never claim the same reminder.
   */
  async claimDue(now: Date, limit: number): Promise<DueReminder[]> {
    const due = this.db
      .select({ id: reservations.id })
      .from(reservations)
      .innerJoin(users, eq(users.id, reservations.userId))
      .where(
        and(
          eq(reservations.status, 'ACTIVE'),
          isNotNull(reservations.remindAt),
          isNull(reservations.reminderSentAt),
          lte(reservations.remindAt, now),
          gt(reservations.startAt, now),
          isNotNull(users.remindLeadMin),
          eq(users.isDemo, false),
        ),
      )
      .orderBy(asc(reservations.remindAt))
      .limit(limit)
      .for('update', { of: reservations, skipLocked: true });

    const claimed = await this.db
      .update(reservations)
      .set({ reminderSentAt: now })
      .where(and(inArray(reservations.id, due), isNull(reservations.reminderSentAt)))
      .returning({ id: reservations.id });
    if (claimed.length === 0) {
      return [];
    }

    const rows = await this.db
      .select({
        reservationId: reservations.id,
        start: reservations.startAt,
        end: reservations.endAt,
        remindAt: reservations.remindAt,
        email: users.email,
        firstName: users.firstName,
        charger: {
          code: chargers.code,
          name: chargers.name,
          city: chargers.city,
          powerKw: chargers.powerKw,
        },
      })
      .from(reservations)
      .innerJoin(users, eq(users.id, reservations.userId))
      .innerJoin(chargers, eq(chargers.id, reservations.chargerId))
      .where(
        inArray(
          reservations.id,
          claimed.map((row) => row.id),
        ),
      )
      .orderBy(asc(reservations.remindAt));
    // Claimed rows were selected with a reminder time, so it is there.
    return rows.flatMap((row) => (row.remindAt ? [{ ...row, remindAt: row.remindAt }] : []));
  }

  /** Gives back a claimed reminder whose e-mail did not go out, so the next run tries again. */
  async release(reservationId: string, claimedAt: Date): Promise<void> {
    await this.db
      .update(reservations)
      .set({ reminderSentAt: null })
      .where(and(eq(reservations.id, reservationId), eq(reservations.reminderSentAt, claimedAt)));
  }

  /**
   * Sets the reminder lead of an account (`null` turns reminders off) and, for a lead, moves the
   * reminders of its active reservations that have not gone out to `start − lead` (D-193). A
   * reminder whose new time has already passed keeps its old one: the reservation is too near to
   * be reminded of so early, and an e-mail at once would name a lead that is not true.
   * @returns whether the account exists.
   */
  async updateLead(userId: string, lead: RemindLead | null, now: Date): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      const updated = await tx
        .update(users)
        .set({ remindLeadMin: lead })
        .where(eq(users.id, userId))
        .returning({ id: users.id });
      if (updated.length === 0) {
        return false;
      }
      if (lead !== null) {
        const moved = sql<Date>`${reservations.startAt} - make_interval(mins => ${lead}::int)`;
        await tx
          .update(reservations)
          .set({ remindAt: moved })
          .where(
            and(
              eq(reservations.userId, userId),
              eq(reservations.status, 'ACTIVE'),
              isNotNull(reservations.remindAt),
              isNull(reservations.reminderSentAt),
              sql`${moved} > ${now.toISOString()}::timestamptz`,
            ),
          );
      }
      return true;
    });
  }
}
