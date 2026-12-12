import { randomUUID } from 'node:crypto';

import { DEFAULT_COLOR_MODE, DEFAULT_REMIND_LEAD_MIN, DEFAULT_THEME } from '@ev/shared';
import { eq } from 'drizzle-orm';

import { DEMO_ACCOUNT } from '../../auth/demo-account';
import { hashPassword } from '../../auth/password';
import type { Database } from '../database.tokens';
import { PG_EXCLUSION_VIOLATION, pgErrorCode } from '../pg-error';
import { chargers, reservations, users } from '../schema';
import { demoReservations } from './demo-reservations';

export interface DemoSeedResult {
  reservations: number;
  /** Reservations left out because someone else had reserved the charger at that time. */
  skipped: number;
}

/**
 * Creates the demo account, or resets it by e-mail, and replaces its reservations with fresh ones
 * around `now` (D-146). Running it again restores what visitors cancelled or changed. Expects the
 * sample chargers to be there (`seedChargers`).
 */
export async function seedDemoAccount(db: Database, now: Date): Promise<DemoSeedResult> {
  // A password nobody knows: the account is entered only through `POST /api/auth/demo`.
  const passwordHash = await hashPassword(randomUUID());
  const account = {
    ...DEMO_ACCOUNT,
    theme: DEFAULT_THEME,
    colorMode: DEFAULT_COLOR_MODE,
    remindLeadMin: DEFAULT_REMIND_LEAD_MIN,
    isDemo: true,
    passwordHash,
  };
  const [user] = await db
    .insert(users)
    .values(account)
    .onConflictDoUpdate({ target: users.email, set: account })
    .returning({ id: users.id });
  if (!user) {
    throw new Error('INSERT … RETURNING returned no row.');
  }

  // Deleted, not cancelled: the demo's history is sample data, not worth keeping.
  await db.delete(reservations).where(eq(reservations.userId, user.id));

  const chargerIds = new Map(
    (await db.select({ id: chargers.id, code: chargers.code }).from(chargers)).map((row) => [
      row.code,
      row.id,
    ]),
  );
  const result: DemoSeedResult = { reservations: 0, skipped: 0 };
  // One by one, so a time taken by a real reservation skips only that one (D-157).
  for (const reservation of demoReservations(now)) {
    const chargerId = chargerIds.get(reservation.chargerCode);
    if (!chargerId) {
      throw new Error(`Charger ${reservation.chargerCode} is missing; seed the chargers first.`);
    }
    try {
      await db.insert(reservations).values({
        chargerId,
        userId: user.id,
        startAt: reservation.start,
        endAt: reservation.end,
        status: reservation.cancelledAt ? 'CANCELLED' : 'ACTIVE',
        createdAt: reservation.createdAt,
        cancelledAt: reservation.cancelledAt,
        cancelledBy: reservation.cancelledAt ? 'USER' : null,
        remindAt: reservation.remindAt,
        reminderSentAt: reservation.reminderSentAt,
        checkedInAt: reservation.checkedInAt,
        checkInMethod: reservation.checkedInAt ? 'LOCATION' : null,
      });
      result.reservations += 1;
    } catch (error) {
      if (pgErrorCode(error) !== PG_EXCLUSION_VIOLATION) {
        throw error;
      }
      result.skipped += 1;
    }
  }
  return result;
}
