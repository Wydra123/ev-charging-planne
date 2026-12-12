import type { AdminUser } from '@ev/shared';
import { Injectable } from '@nestjs/common';

import { type AdminUserRow, AdminUsersRepository } from './admin-users.repository';

/** The accounts of the admin panel (D-208). */
@Injectable()
export class AdminUsersService {
  constructor(private readonly repository: AdminUsersRepository) {}

  /** Every account with its reservation history, the newest first. */
  async list(): Promise<AdminUser[]> {
    const rows = await this.repository.findAll();
    return rows.map(toAdminUser);
  }
}

function toAdminUser(row: AdminUserRow): AdminUser {
  // Sessions end at sign-out, so the latest sign-in is known only while it lasts.
  const lastActive = [row.createdAt, row.lastReservationAt, row.lastSessionAt].reduce<Date>(
    (latest, at) => (at && at > latest ? at : latest),
    row.createdAt,
  );
  return {
    id: row.id,
    email: row.email,
    firstName: row.firstName,
    lastName: row.lastName,
    role: row.role,
    isDemo: row.isDemo,
    createdAt: row.createdAt.toISOString(),
    lastActiveAt: lastActive.toISOString(),
    reservations: row.reservations,
    noShows: row.noShows,
    reservationsBlockedUntil: row.reservationsBlockedUntil?.toISOString() ?? null,
  };
}
