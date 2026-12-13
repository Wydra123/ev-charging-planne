import { type Me, reservationNumber, type UpdateNotificationsRequest } from '@ev/shared';
import { Inject, Injectable, Logger } from '@nestjs/common';

import { UnauthenticatedError } from '../auth/auth.errors';
import { ActivityLog } from '../activity/activity-log';
import { Clock } from '../common/clock';
import { EnergyService } from '../energy/energy.service';
import { Mailer } from '../mail/mailer';
import { type ForecastSlot, windowCleanShare } from './domain/window-clean-share';
import { reminderEmail } from './reminder-email';
import { type DueReminder, RemindersRepository } from './reminders.repository';
import { REMINDERS_CONFIG, type RemindersConfig } from './reminders.tokens';

export const REMINDER_BATCH_SIZE = 50;

const MINUTE_MS = 60 * 1000;

export interface ReminderRun {
  sent: number;
  failed: number;
}

@Injectable()
export class RemindersService {
  private readonly logger = new Logger(RemindersService.name);

  constructor(
    private readonly repository: RemindersRepository,
    private readonly energyService: EnergyService,
    private readonly mailer: Mailer,
    private readonly clock: Clock,
    @Inject(REMINDERS_CONFIG) private readonly config: RemindersConfig,
    private readonly activity: ActivityLog,
  ) {}

  async runDue(): Promise<ReminderRun> {
    const now = this.clock.now();
    const due = await this.repository.claimDue(now, REMINDER_BATCH_SIZE);
    const run: ReminderRun = { sent: 0, failed: 0 };
    if (due.length > 0) {
      const forecast = await this.forecast();
      for (const reminder of due) {
        const mail = {
          source: 'MAIL',
          action: 'mail.reminder',
          actor: reminder.email,
          details: {
            reservation: reservationNumber(reminder.reservationId),
            charger: reminder.charger.code,
          },
        } as const;
        try {
          await this.mailer.send({ to: reminder.email, ...this.emailOf(reminder, forecast) });
          run.sent += 1;
          await this.activity.record(mail);
        } catch (error) {
          run.failed += 1;
          this.logger.error(
            `Reminder of reservation ${reminder.reservationId} not sent: ${describe(error)}`,
          );
          await this.repository.release(reminder.reservationId, now);
          await this.activity.record({ ...mail, ok: false });
        }
      }
    }
    await this.activity.record({
      source: 'CRON',
      action: 'cron.reminders',
      ok: run.failed === 0,
      details: { sent: run.sent, failed: run.failed },
    });
    return run;
  }

  async updateNotifications(me: Me, request: UpdateNotificationsRequest): Promise<Me> {
    if (!(await this.repository.updateLead(me.id, request.remindLeadMin, this.clock.now()))) {
      throw new UnauthenticatedError();
    }
    return { ...me, remindLeadMin: request.remindLeadMin };
  }

  private emailOf(reminder: DueReminder, forecast: readonly ForecastSlot[]) {
    return reminderEmail({
      firstName: reminder.firstName,
      reservationId: reminder.reservationId,
      start: reminder.start,
      end: reminder.end,
      leadMin: Math.round((reminder.start.getTime() - reminder.remindAt.getTime()) / MINUTE_MS),
      charger: reminder.charger,
      cleanShare: windowCleanShare(forecast, reminder.start, reminder.end),
      appUrl: this.config.appUrl,
    });
  }

  private async forecast(): Promise<ForecastSlot[]> {
    try {
      const { slots } = await this.energyService.getCleanShareForecast();
      return slots.map((slot) => ({
        from: new Date(slot.from),
        to: new Date(slot.to),
        cleanShare: slot.cleanShare,
      }));
    } catch (error) {
      this.logger.warn(`Reminders go out without the forecast: ${describe(error)}`);
      return [];
    }
  }
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
