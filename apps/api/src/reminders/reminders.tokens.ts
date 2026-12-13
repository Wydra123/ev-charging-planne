export interface RemindersConfig {
  cronSecret: string | undefined;
  appUrl: string;
}

export const REMINDERS_CONFIG = Symbol('REMINDERS_CONFIG');
