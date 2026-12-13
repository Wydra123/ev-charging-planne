import type { AdminEmailRequest, AdminUser, Me } from '@ev/shared';
import { Injectable, Logger } from '@nestjs/common';

import { ActivityLog } from '../activity/activity-log';
import { Clock } from '../common/clock';
import { Mailer } from '../mail/mailer';
import { adminEmail } from './admin-email';
import { AdminNotBlockableError, EmailNotSentError, UserNotFoundError } from './admin-users.errors';
import { type AdminUserRow, AdminUsersRepository } from './admin-users.repository';

@Injectable()
export class AdminUsersService {
  private readonly logger = new Logger(AdminUsersService.name);

  constructor(
    private readonly repository: AdminUsersRepository,
    private readonly activity: ActivityLog,
    private readonly mailer: Mailer,
    private readonly clock: Clock,
  ) {}

  async list(): Promise<AdminUser[]> {
    const rows = await this.repository.findAll();
    return rows.map(toAdminUser);
  }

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
