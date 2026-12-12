import type { AdminUser, Me } from '@ev/shared';
import { Injectable } from '@nestjs/common';

import { ActivityLog } from '../activity/activity-log';
import { Clock } from '../common/clock';
import { AdminNotBlockableError, UserNotFoundError } from './admin-users.errors';
import { type AdminUserRow, AdminUsersRepository } from './admin-users.repository';

/** The accounts of the admin panel (D-208). */
@Injectable()
export class AdminUsersService {
  constructor(
    private readonly repository: AdminUsersRepository,
    private readonly activity: ActivityLog,
    private readonly clock: Clock,
  ) {}

  /** Every account with its reservation history, the newest first. */
  async list(): Promise<AdminUser[]> {
    const rows = await this.repository.findAll();
    return rows.map(toAdminUser);
  }

  /**
   * Blocks the account's new reservations until an admin unblocks it (D-209); its reservations so
   * far stay, and it can still sign in and cancel them. Blocking a blocked account changes nothing.
   *
   * @throws UserNotFoundError when no account has this id.
   * @throws AdminNotBlockableError for an admin, the caller included.
   */
  async block(admin: Me, id: string): Promise<AdminUser> {
    const user = await this.find(id);
    if (user.role === 'ADMIN') {
      throw new AdminNotBlockableError();
    }
    await this.repository.block(id, this.clock.now());
    await this.activity.record({
      source: 'ADMIN',
      action: 'admin.block',
      actor: admin.email,
      details: { user: user.email },
    });
    return toAdminUser(await this.find(id));
  }

  /**
   * Lifts every block of the account: the admin's and the one after no-shows (D-209).
   *
   * @throws UserNotFoundError when no account has this id.
   */
  async unblock(admin: Me, id: string): Promise<AdminUser> {
    const user = await this.find(id);
    await this.repository.unblock(id);
    await this.activity.record({
      source: 'ADMIN',
      action: 'admin.unblock',
      actor: admin.email,
      details: { user: user.email },
    });
    return toAdminUser(await this.find(id));
  }

  private async find(id: string): Promise<AdminUserRow> {
    const user = await this.repository.findById(id);
    if (!user) {
      throw new UserNotFoundError(id);
    }
    return user;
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
    blockedAt: row.blockedAt?.toISOString() ?? null,
  };
}
