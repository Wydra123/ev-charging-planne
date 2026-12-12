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

/** How many reminders one run sends at most; the rest wait for the next run. */
export const REMINDER_BATCH_SIZE = 50;

const MINUTE_MS = 60 * 1000;

/** What one run did. */
export interface ReminderRun {
  sent: number;
  failed: number;
}

/** Sends the reminder e-mails that are due (D-192). */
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

  /**
   * Claims the due reminders and e-mails them one by one. A reminder whose e-mail fails is given
   * back, so the next run tries again until the reservation starts.
   */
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
    // Every run, also an empty one: the panel shows when the job last ran (D-203).
    await this.activity.record({
      source: 'CRON',
      action: 'cron.reminders',
      ok: run.failed === 0,
      details: { sent: run.sent, failed: run.failed },
    });
    return run;
  }

  /**
   * Sets the reminder lead of `me` (D-193): `null` turns reminders off; a lead also moves the
   * reminders of upcoming reservations that have not gone out.
   *
   * @throws UnauthenticatedError (401) when the account was deleted meanwhile.
   */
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

  /** The clean share forecast, or none when it cannot be had: reminders go out without it. */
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
