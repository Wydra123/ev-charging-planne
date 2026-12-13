import type { ActivityEntry, AdminOverview, AdminReservation, AdminUser, Me } from '@ev/shared';
import { http, HttpResponse } from 'msw';

import { KASIA } from './accounts';
import { CHARGERS } from './chargers';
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

const CLIENTS = {
  kasia: { id: '6c1e2a40-1b2c-4d3e-8f4a-5b6c7d8e9f01', firstName: 'Kasia', lastName: 'Dąbrowska' },
  tomek: { id: '6c1e2a40-1b2c-4d3e-8f4a-5b6c7d8e9f02', firstName: 'Tomek', lastName: 'Wiśniewski' },
  ola: { id: '6c1e2a40-1b2c-4d3e-8f4a-5b6c7d8e9f03', firstName: 'Ola', lastName: 'Zielińska' },
  piotr: { id: '6c1e2a40-1b2c-4d3e-8f4a-5b6c7d8e9f04', firstName: 'Piotr', lastName: null },
  marek: { id: '6c1e2a40-1b2c-4d3e-8f4a-5b6c7d8e9f05', firstName: 'Marek', lastName: 'Lis' },
} as const;

function charger(code: string): AdminReservation['charger'] {
  const found = CHARGERS.find((each) => each.code === code);
  if (!found) {
    throw new Error(`No sample charger ${code}`);
  }
  return { id: found.id, code: found.code, name: found.name, city: found.city };
}

function reservation(
  id: string,
  client: keyof typeof CLIENTS,
  chargerCode: string,
  [start, end]: [string, string],
  values: Partial<AdminReservation> = {},
): AdminReservation {
  return {
    id,
    charger: charger(chargerCode),
    start: `2026-12-${start}:00.000Z`,
    end: `2026-12-${end}:00.000Z`,
    status: 'ACTIVE',
    createdAt: '2026-12-01T10:00:00.000Z',
    cancelledAt: null,
    checkedInAt: null,
    user: { ...CLIENTS[client], email: `${client}@example.com` },
    checkInMethod: null,
    cancelledBy: null,
    ...values,
  };
}

/** The reservations of the design at 13:41 UTC on 9 Dec, the latest start first as the API sends them. */
export const RESERVATIONS: AdminReservation[] = [
  reservation('3f9a2c7e-0000-4000-8000-000000000001', 'ola', 'LDN-01', ['11T07:00', '11T09:00']),
  reservation('b41d8e02-0000-4000-8000-000000000002', 'tomek', 'EDI-01', ['10T12:00', '10T15:00']),
  reservation('7c25e9a1-0000-4000-8000-000000000003', 'kasia', 'LDN-01', ['09T19:00', '09T21:00']),
  reservation('e8136b4f-0000-4000-8000-000000000004', 'marek', 'BRS-01', ['09T12:30', '09T14:30'], {
    checkedInAt: '2026-12-09T12:41:00.000Z',
    checkInMethod: 'CODE',
  }),
  reservation('52ad07c3-0000-4000-8000-000000000005', 'tomek', 'LDN-01', ['09T10:00', '09T12:00'], {
    status: 'NO_SHOW',
  }),
  reservation('a9f4316d-0000-4000-8000-000000000006', 'ola', 'MAN-01', ['09T08:00', '09T10:00'], {
    checkedInAt: '2026-12-09T07:56:00.000Z',
    checkInMethod: 'LOCATION',
  }),
  reservation('1d7be850-0000-4000-8000-000000000007', 'tomek', 'BRS-01', ['08T09:00', '08T10:00'], {
    status: 'CANCELLED',
    cancelledAt: '2026-12-07T20:00:00.000Z',
    cancelledBy: 'USER',
  }),
  reservation('c6024f9b-0000-4000-8000-000000000008', 'piotr', 'MAN-01', ['07T18:00', '07T20:00'], {
    status: 'NO_SHOW',
  }),
  reservation('8e5a1d27-0000-4000-8000-000000000009', 'tomek', 'MAN-01', ['04T17:00', '04T18:00'], {
    status: 'NO_SHOW',
  }),
];

/** Serves `GET /api/admin/reservations` with `reservations`. */
export function serveReservations(reservations: AdminReservation[] = RESERVATIONS) {
  server.use(http.get(apiUrl('/api/admin/reservations'), () => HttpResponse.json(reservations)));
}

function account(
  client: keyof typeof CLIENTS,
  values: Partial<AdminUser> & Pick<AdminUser, 'createdAt' | 'lastActiveAt'>,
): AdminUser {
  return {
    ...CLIENTS[client],
    email: `${client}@example.com`,
    role: 'USER',
    isDemo: false,
    reservations: 0,
    noShows: 0,
    reservationsBlockedUntil: null,
    blockedAt: null,
    ...values,
  };
}

/** The accounts of the design at 13:41 UTC on 9 Dec, the newest first as the API sends them. */
export const USERS: AdminUser[] = [
  account('kasia', {
    isDemo: true,
    createdAt: '2026-12-01T09:00:00.000Z',
    lastActiveAt: '2026-12-09T13:38:00.000Z',
    reservations: 9,
  }),
  account('marek', {
    createdAt: '2026-11-28T09:00:00.000Z',
    lastActiveAt: '2026-12-07T18:00:00.000Z',
    reservations: 4,
  }),
  account('piotr', {
    createdAt: '2026-11-20T09:00:00.000Z',
    lastActiveAt: '2026-12-05T10:00:00.000Z',
    reservations: 2,
    noShows: 2,
    blockedAt: '2026-12-08T09:30:00.000Z',
  }),
  account('tomek', {
    createdAt: '2026-11-12T09:00:00.000Z',
    lastActiveAt: '2026-12-08T21:04:00.000Z',
    reservations: 6,
    noShows: 3,
    reservationsBlockedUntil: '2026-12-16T10:15:00.000Z',
  }),
  account('ola', {
    createdAt: '2026-11-03T09:00:00.000Z',
    lastActiveAt: '2026-12-09T09:12:00.000Z',
    reservations: 14,
    noShows: 1,
  }),
  {
    id: ANNA.id,
    email: ANNA.email,
    firstName: ANNA.firstName,
    lastName: ANNA.lastName,
    role: 'ADMIN',
    isDemo: false,
    createdAt: '2026-10-01T09:00:00.000Z',
    lastActiveAt: '2026-12-09T13:39:00.000Z',
    reservations: 0,
    noShows: 0,
    reservationsBlockedUntil: null,
    blockedAt: null,
  },
];

/** Serves `GET /api/admin/users` with `users`. */
export function serveUsers(users: AdminUser[] = USERS) {
  server.use(http.get(apiUrl('/api/admin/users'), () => HttpResponse.json(users)));
}
