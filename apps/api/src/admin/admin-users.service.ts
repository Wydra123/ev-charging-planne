import type { AdminEmailRequest, AdminUser, Me } from '@ev/shared';
import { Injectable, Logger } from '@nestjs/common';

import { ActivityLog } from '../activity/activity-log';
import { Clock } from '../common/clock';
import { Mailer } from '../mail/mailer';
import { adminEmail } from './admin-email';
import { AdminNotBlockableError, EmailNotSentError, UserNotFoundError } from './admin-users.errors';
import { type AdminUserRow, AdminUsersRepository } from './admin-users.repository';

/** The accounts of the admin panel (D-208). */
@Injectable()
export class AdminUsersService {
  private readonly logger = new Logger(AdminUsersService.name);

  constructor(
    private readonly repository: AdminUsersRepository,
    private readonly activity: ActivityLog,
    private readonly mailer: Mailer,
    private readonly clock: Clock,
  ) {}

  /** Every account with its reservation history, the newest first. */
  async list(): Promise<AdminUser[]> {
    const rows = await this.repository.findAll();
    return rows.map(toAdminUser);
  }

  /**
   * Blocks the account until an admin unblocks it (D-209): it is signed out at once and cannot sign
   * in (D-221), and its reservations that have not started are cancelled, without e-mails (D-222).
   * A started one runs to its end. Blocking a blocked account keeps the first time.
   *
   * @throws UserNotFoundError when no account has this id.
   * @throws AdminNotBlockableError for an admin, the caller included.
   */
  async block(admin: Me, id: string): Promise<AdminUser> {
    const user = await this.find(id);
    if (user.role === 'ADMIN') {
      throw new AdminNotBlockableError();
    }
    const cancelled = await this.repository.block(id, this.clock.now());
    await this.activity.record({
      source: 'ADMIN',
      action: 'admin.block',
      actor: admin.email,
      details: { user: user.email, cancelled },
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

  /**
   * Sends the user an e-mail the admin wrote (D-210), logged with its subject either way.
   *
   * @throws UserNotFoundError when no account has this id.
   * @throws EmailNotSentError when the mail service did not take it.
   */
  async email(admin: Me, id: string, message: AdminEmailRequest): Promise<void> {
    const user = await this.find(id);
    let sent = true;
    try {
      await this.mailer.send({ to: user.email, ...adminEmail(message.subject, message.body) });
    } catch (error) {
      sent = false;
      this.logger.warn(
        `Admin e-mail not sent: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
    await this.activity.record({
      source: 'MAIL',
      action: 'mail.admin',
      ok: sent,
      actor: admin.email,
      details: { user: user.email, subject: message.subject },
    });
    if (!sent) {
      throw new EmailNotSentError();
    }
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
