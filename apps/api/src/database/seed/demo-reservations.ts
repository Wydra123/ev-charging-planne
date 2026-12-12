import { DEFAULT_REMIND_LEAD_MIN } from '@ev/shared';

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/** A reservation of the demo account, ready to insert. */
export interface DemoReservation {
  chargerCode: string;
  start: Date;
  end: Date;
  createdAt: Date;
  cancelledAt: Date | null;
  /** When the reminder is due (D-190); `null` for none. */
  remindAt: Date | null;
  reminderSentAt: Date | null;
  /** When arrival was confirmed (D-149); only the finished one, which the client attended. */
  checkedInAt: Date | null;
}

/**
 * The demo account's reservations around `now`, like the "My reservations" screen of the design
 * (D-146): three upcoming (the first in a few hours) and two past, one of them cancelled.
 * Starts are on full hours, so they follow the booking rules (D-21) although the seed inserts
 * them directly. As in the design, one upcoming reservation has no reminder and the finished one
 * had its reminder sent (D-193); the demo account never gets e-mails (D-192).
 */
export function demoReservations(now: Date): DemoReservation[] {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const nextHour = Math.ceil(now.getTime() / HOUR_MS) * HOUR_MS;
  /** `days` days after today's midnight (UTC), at `hour` o'clock. */
  const at = (days: number, hour: number) => new Date(today + days * DAY_MS + hour * HOUR_MS);
  const lasting = (start: Date, hours: number) => new Date(start.getTime() + hours * HOUR_MS);
  const reminderOf = (start: Date) =>
    new Date(start.getTime() - DEFAULT_REMIND_LEAD_MIN * MINUTE_MS);

  const soon = new Date(nextHour + 3 * HOUR_MS);
  const inTwoDays = at(2, 7);
  const inThreeDays = at(3, 16);
  const yesterday = at(-1, 10);
  const threeDaysAgo = at(-3, 14);

  return [
    {
      chargerCode: 'LDN-01',
      start: soon,
      end: lasting(soon, 2),
      createdAt: now,
      cancelledAt: null,
      remindAt: reminderOf(soon),
      reminderSentAt: null,
      checkedInAt: null,
    },
    {
      chargerCode: 'LDN-01',
      start: inTwoDays,
      end: lasting(inTwoDays, 2),
      createdAt: now,
      cancelledAt: null,
      remindAt: reminderOf(inTwoDays),
      reminderSentAt: null,
      checkedInAt: null,
    },
    {
      chargerCode: 'BRS-01',
      start: inThreeDays,
      end: lasting(inThreeDays, 2),
      createdAt: now,
      cancelledAt: null,
      remindAt: null,
      reminderSentAt: null,
      checkedInAt: null,
    },
    {
      chargerCode: 'MAN-01',
      start: yesterday,
      end: lasting(yesterday, 2),
      createdAt: at(-4, 9),
      cancelledAt: null,
      remindAt: reminderOf(yesterday),
      reminderSentAt: reminderOf(yesterday),
      checkedInAt: new Date(yesterday.getTime() - 5 * MINUTE_MS),
    },
    {
      chargerCode: 'EDI-01',
      start: threeDaysAgo,
      end: lasting(threeDaysAgo, 2),
      createdAt: at(-5, 9),
      cancelledAt: at(-4, 18),
      remindAt: null,
      reminderSentAt: null,
      checkedInAt: null,
    },
  ];
}
