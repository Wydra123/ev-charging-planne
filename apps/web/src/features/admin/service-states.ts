import type { AdminOverview, JobRun } from '@ev/shared';

/** How a service of the overview is doing: the dot and the word next to it. */
export type ServiceState = 'ok' | 'warn' | 'error' | 'unknown';

/** A job that has not run for this long is late: it runs every 15 minutes (D-195). */
export const JOB_LATE_MS = 60 * 60 * 1000;

/** From this share of Resend's daily limit the mail service needs attention. */
export const MAIL_WARN_SHARE = 0.8;

/** The share of the day's requests answered without an error, 0–100; `null` without requests. */
export function okShare(traffic: AdminOverview['traffic']): number | null {
  if (traffic.requests === 0) {
    return null;
  }
  return (
    ((traffic.requests - traffic.clientErrors - traffic.serverErrors) / traffic.requests) * 100
  );
}

/** Fine after a successful fetch, failing when the latest try failed; unknown before any. */
export function carbonState({
  fetchedAt,
  failedAt,
}: AdminOverview['carbonIntensity']): ServiceState {
  if (failedAt && (!fetchedAt || Date.parse(failedAt) > Date.parse(fetchedAt))) {
    return 'error';
  }
  return fetchedAt ? 'ok' : 'unknown';
}

/** A job is fine when its latest run went well and is recent. */
export function jobState(run: JobRun, now: string): ServiceState {
  if (!run) {
    return 'warn';
  }
  if (!run.ok) {
    return 'error';
  }
  return Date.parse(now) - Date.parse(run.at) > JOB_LATE_MS ? 'warn' : 'ok';
}

/** Mail needs attention when it only goes to the log, failed today, or nears the daily limit. */
export function mailState(mail: AdminOverview['mail']): ServiceState {
  if (!mail.delivers || mail.failedToday > 0) {
    return 'warn';
  }
  return mail.sentToday >= mail.dailyLimit * MAIL_WARN_SHARE ? 'warn' : 'ok';
}
