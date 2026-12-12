/** What the reminder dispatch needs from the environment (D-192). */
export interface RemindersConfig {
  /** The `X-Cron-Secret` the dispatch requires; without one it refuses every call. */
  cronSecret: string | undefined;
  /** Origin of the web app, for the links in the e-mails. */
  appUrl: string;
}

/** Injection token for {@link RemindersConfig}; tests replace it. */
export const REMINDERS_CONFIG = Symbol('REMINDERS_CONFIG');
