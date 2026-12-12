import { Module } from '@nestjs/common';

import { ActivityModule } from '../activity/activity.module';
import { AuthCoreModule } from '../auth/auth-core.module';
import { EnergyModule } from '../energy/energy.module';
import { MailModule } from '../mail/mail.module';
import { TrafficModule } from '../traffic/traffic.module';
import { AdminOverviewRepository } from './admin-overview.repository';
import { AdminReservationsController } from './admin-reservations.controller';
import { AdminReservationsRepository } from './admin-reservations.repository';
import { AdminReservationsService } from './admin-reservations.service';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

/** The admin panel's API (D-205). */
@Module({
  imports: [AuthCoreModule, ActivityModule, TrafficModule, EnergyModule, MailModule],
  controllers: [AdminController, AdminReservationsController],
  providers: [
    AdminOverviewRepository,
    AdminService,
    AdminReservationsRepository,
    AdminReservationsService,
  ],
})
export class AdminModule {}
