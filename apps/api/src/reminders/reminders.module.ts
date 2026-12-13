import { Module } from '@nestjs/common';

import { ActivityModule } from '../activity/activity.module';
import { AuthCoreModule } from '../auth/auth-core.module';
import { APP_CONFIG, type AppConfig } from '../common/config/app-config';
import { EnergyModule } from '../energy/energy.module';
import { MailModule } from '../mail/mail.module';
import { CronSecretGuard } from './cron-secret.guard';
import { NotificationsController } from './notifications.controller';
import { RemindersController } from './reminders.controller';
import { RemindersRepository } from './reminders.repository';
import { RemindersService } from './reminders.service';
import { REMINDERS_CONFIG, type RemindersConfig } from './reminders.tokens';

@Module({
  imports: [MailModule, EnergyModule, AuthCoreModule, ActivityModule],
  controllers: [RemindersController, NotificationsController],
  providers: [
    {
      provide: REMINDERS_CONFIG,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig): RemindersConfig => ({
        cronSecret: config.CRON_SECRET,
        appUrl: config.APP_URL ?? config.CORS_ORIGIN[0] ?? '',
      }),
    },
    RemindersRepository,
    RemindersService,
    CronSecretGuard,
  ],
  exports: [CronSecretGuard, REMINDERS_CONFIG],
})
export class RemindersModule {}
