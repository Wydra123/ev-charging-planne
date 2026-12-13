import type { ActivityEntry } from '@ev/shared';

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

export function activityEvent(entry: ActivityEntry): ActivityEvent {
  const values = entry.details;
  switch (entry.action) {
    case 'auth.login': {
      const refused = values.reason === 'blocked' ? 'authLoginBlocked' : 'authLoginFailed';
      return { key: entry.ok ? 'authLogin' : refused, values };
    }
    case 'auth.register':
      return { key: entry.ok ? 'authRegister' : 'authRegisterFailed', values };
    case 'admin.block': {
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

export type ActivityResult =
  | { kind: 'request'; status: number; ms: number; tone: 'ok' | 'warn' | 'error' }
  | { kind: 'ok' | 'failed' };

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

export function activityActor(entry: ActivityEntry): string | null {
  return entry.actor ? (entry.actor.split('@')[0] ?? entry.actor) : null;
}
