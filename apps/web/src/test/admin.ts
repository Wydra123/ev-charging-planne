import type { ActivityEntry, AdminOverview, Me } from '@ev/shared';
import { http, HttpResponse } from 'msw';

import { KASIA } from './accounts';
import { apiUrl, server } from './msw-server';

/** The admin of the design (design `Admin`). */
export const ANNA: Me = {
  ...KASIA,
  id: '2d7f3a10-4b5c-4e6f-8a9b-0c1d2e3f4a5b',
  email: 'anna.admin@example.com',
  firstName: 'Anna',
  lastName: 'Kowalczyk',
  role: 'ADMIN',
  isDemo: false,
};

/** 24 hours of traffic ending at 13:00 UTC on 9 Dec, the last hour still going. */
function hours(): AdminOverview['traffic']['hours'] {
  return Array.from({ length: 24 }, (_, index) => ({
    hour: new Date(Date.UTC(2026, 11, 8, 14 + index)).toISOString(),
    requests: index === 23 ? 300 : 700 + index * 10,
    clientErrors: index === 10 ? 9 : 2,
    serverErrors: index === 20 ? 2 : 0,
  }));
}

/** The overview of the design at 13:41 UTC on 9 Dec. */
export const OVERVIEW: AdminOverview = {
  generatedAt: '2026-12-09T13:41:07.000Z',
  traffic: { hours: hours(), requests: 18432, clientErrors: 60, serverErrors: 14, averageMs: 21 },
  database: { ok: true, pingMs: 6, sizeBytes: 23_400_000, connections: 14, migrations: 11 },
  reservationsToday: { total: 4, ongoing: 1, noShows: 1 },
  mail: { delivers: true, sentToday: 37, failedToday: 0, dailyLimit: 100 },
  api: { version: '1.4.0', startedAt: '2026-12-08T18:40:00.000Z' },
  carbonIntensity: { fetchedAt: '2026-12-09T13:30:00.000Z', failedAt: null },
  jobs: {
    reminders: { at: '2026-12-09T13:30:02.000Z', ok: true, details: { sent: 3, failed: 0 } },
    noShows: null,
  },
};

/** The log of the design at 13:41 UTC on 9 Dec, newest first. */
export const ACTIVITY: ActivityEntry[] = [
  {
    at: '2026-12-09T13:41:06.000Z',
    source: 'API',
    action: 'api.request',
    ok: true,
    actor: null,
    details: { method: 'GET', path: '/api/energy/best-window', status: 200, ms: 18 },
  },
  {
    at: '2026-12-09T13:41:02.000Z',
    source: 'DB',
    action: 'db.slotTaken',
    ok: false,
    actor: 'kasia.nowak@example.com',
    details: { charger: 'B-02' },
  },
  {
    at: '2026-12-09T13:40:58.000Z',
    source: 'API',
    action: 'api.request',
    ok: false,
    actor: 'kasia.nowak@example.com',
    details: { method: 'POST', path: '/api/reservations', status: 409, ms: 31 },
  },
  {
    at: '2026-12-09T13:40:40.000Z',
    source: 'AUTH',
    action: 'auth.login',
    ok: true,
    actor: 'kasia.nowak@example.com',
    details: {},
  },
  {
    at: '2026-12-09T13:30:02.000Z',
    source: 'CRON',
    action: 'cron.reminders',
    ok: true,
    actor: null,
    details: { sent: 3, failed: 0 },
  },
  {
    at: '2026-12-09T13:30:01.000Z',
    source: 'MAIL',
    action: 'mail.reminder',
    ok: true,
    actor: 'tomek.wisniewski@example.com',
    details: { reservation: 'R-7KQ2M', charger: 'A-01' },
  },
  {
    at: '2026-12-09T13:12:00.000Z',
    source: 'ADMIN',
    action: 'admin.block',
    ok: true,
    actor: 'anna.admin@example.com',
    details: { user: 'marek.zielinski@example.com' },
  },
];

/**
 * Serves `GET /api/admin/activity` from `entries`, filtered by the `source` asked for, and returns
 * the sources asked for, in order (`'all'` for no source).
 */
export function serveActivity(entries: ActivityEntry[] = ACTIVITY): string[] {
  const asked: string[] = [];
  server.use(
    http.get(apiUrl('/api/admin/activity'), ({ request }) => {
      const source = new URL(request.url).searchParams.get('source');
      asked.push(source ?? 'all');
      return HttpResponse.json({
        entries: entries.filter((entry) => source === null || entry.source === source),
      });
    }),
  );
  return asked;
}
