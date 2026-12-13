import type { AdminOverview, JobRun } from '@ev/shared';

export type ServiceState = 'ok' | 'warn' | 'error' | 'unknown';

export const JOB_LATE_MS = 60 * 60 * 1000;

export const MAIL_WARN_SHARE = 0.8;

export function okShare(traffic: AdminOverview['traffic']): number | null {
  if (traffic.requests === 0) {
    return null;
  }
  return (
    ((traffic.requests - traffic.clientErrors - traffic.serverErrors) / traffic.requests) * 100
  );
}

export function carbonState({
  fetchedAt,
  failedAt,
}: AdminOverview['carbonIntensity']): ServiceState {
  if (failedAt && (!fetchedAt || Date.parse(failedAt) > Date.parse(fetchedAt))) {
    return 'error';
  }
  return fetchedAt ? 'ok' : 'unknown';
}

export function jobState(run: JobRun, now: string): ServiceState {
  if (!run) {
    return 'warn';
  }
  if (!run.ok) {
    return 'error';
  }
  return Date.parse(now) - Date.parse(run.at) > JOB_LATE_MS ? 'warn' : 'ok';
}

export function mailState(mail: AdminOverview['mail']): ServiceState {
  if (!mail.delivers || mail.failedToday > 0) {
    return 'warn';
  }
  return mail.sentToday >= mail.dailyLimit * MAIL_WARN_SHARE ? 'warn' : 'ok';
}
