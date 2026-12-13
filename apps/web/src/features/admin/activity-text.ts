import type { ActivityEntry } from '@ev/shared';

/** How an entry's event is worded: a translation with the entry's details, or its bare action. */
export type ActivityEvent =
  { key: ActivityEventKey; values: Record<string, unknown> } | { raw: string };

export type ActivityEventKey =
  | 'request'
  | 'authLogin'
  | 'authLoginFailed'
  | 'authLoginBlocked'
  | 'authRegister'
  | 'authRegisterFailed'
  | 'authDemo'
  | 'mailReminder'
  | 'mailCancelled'
  | 'mailBooked'
  | 'mailAdmin'
  | 'cronReminders'
  | 'cronNoShows'
  | 'dbSlotTaken'
  | 'adminAttended'
  | 'adminAttendedUnblocked'
  | 'adminCancel'
  | 'adminBlock'
  | 'adminBlockCancelled'
  | 'adminUnblock';

/** Actions worded the same whether they went well; the rest have a „…Failed” wording too. */
const KEYS: Record<string, ActivityEventKey> = {
  'api.request': 'request',
  'auth.demo': 'authDemo',
  'mail.reminder': 'mailReminder',
  'mail.cancelled': 'mailCancelled',
  'mail.booked': 'mailBooked',
  'mail.admin': 'mailAdmin',
  'cron.reminders': 'cronReminders',
  'cron.noShows': 'cronNoShows',
  'db.slotTaken': 'dbSlotTaken',
  'admin.cancel': 'adminCancel',
  'admin.unblock': 'adminUnblock',
};

/**
 * The wording of an entry (D-203): the API logs codes and details, the panel words them in the
 * visitor's language. An action this version does not know yet is shown by its name.
 */
export function activityEvent(entry: ActivityEntry): ActivityEvent {
  const values = entry.details;
  switch (entry.action) {
    case 'auth.login': {
      // The right password of a blocked account is refused for another reason (D-221).
      const refused = values.reason === 'blocked' ? 'authLoginBlocked' : 'authLoginFailed';
      return { key: entry.ok ? 'authLogin' : refused, values };
    }
    case 'auth.register':
      return { key: entry.ok ? 'authRegister' : 'authRegisterFailed', values };
    case 'admin.block': {
      // A block cancels the account's upcoming reservations (D-222); most have none to cancel.
      const cancelled = typeof values.cancelled === 'number' && values.cancelled > 0;
      return { key: cancelled ? 'adminBlockCancelled' : 'adminBlock', values };
    }
    case 'admin.attended':
      return { key: values.unblocked ? 'adminAttendedUnblocked' : 'adminAttended', values };
    default: {
      const key = KEYS[entry.action];
      return key ? { key, values } : { raw: entry.action };
    }
  }
}

/** How the result column reads and how it is coloured. */
export type ActivityResult =
  | { kind: 'request'; status: number; ms: number; tone: 'ok' | 'warn' | 'error' }
  | { kind: 'ok' | 'failed' };

/** An API request shows its status and time, coloured by the status; other entries OK or failed. */
export function activityResult(entry: ActivityEntry): ActivityResult {
  const { status, ms } = entry.details;
  if (entry.action === 'api.request' && typeof status === 'number' && typeof ms === 'number') {
    return {
      kind: 'request',
      status,
      ms,
      tone: status >= 500 ? 'error' : status >= 400 ? 'warn' : 'ok',
    };
  }
  return { kind: entry.ok ? 'ok' : 'failed' };
}

/** Who did it, short as in the design: the e-mail before „@”; `null` for a visitor or the system. */
export function activityActor(entry: ActivityEntry): string | null {
  return entry.actor ? (entry.actor.split('@')[0] ?? entry.actor) : null;
}
