import { Module } from '@nestjs/common';

import { ActivityModule } from '../activity/activity.module';
import { AuthCoreModule } from '../auth/auth-core.module';
import { APP_CONFIG, type AppConfig } from '../common/config/app-config';
import { EnergyModule } from '../energy/energy.module';
import { MailModule } from '../mail/mail.module';
import { TrafficModule } from '../traffic/traffic.module';
import { AdminOverviewRepository } from './admin-overview.repository';
import { AdminReservationsController } from './admin-reservations.controller';
import { AdminReservationsRepository } from './admin-reservations.repository';
import { AdminReservationsService } from './admin-reservations.service';
import { AdminUsersController } from './admin-users.controller';
import { AdminUsersRepository } from './admin-users.repository';
import { AdminUsersService } from './admin-users.service';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { ADMIN_CONFIG, type AdminConfig } from './admin.tokens';

/** The admin panel's API (D-205). */
@Module({
  imports: [AuthCoreModule, ActivityModule, TrafficModule, EnergyModule, MailModule],
  controllers: [AdminController, AdminReservationsController, AdminUsersController],
  providers: [
    {
      provide: ADMIN_CONFIG,
      inject: [APP_CONFIG],
      // The web app is the first allowed origin unless set apart, as for the reminders.
      useFactory: (config: AppConfig): AdminConfig => ({
        appUrl: config.APP_URL ?? config.CORS_ORIGIN[0] ?? '',
      }),
    },
    AdminOverviewRepository,
    AdminService,
    AdminReservationsRepository,
    AdminReservationsService,
    AdminUsersRepository,
    AdminUsersService,
  ],
})
export class AdminModule {}
