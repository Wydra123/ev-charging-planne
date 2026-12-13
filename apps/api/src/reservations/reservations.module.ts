import { Module } from '@nestjs/common';

import { ActivityModule } from '../activity/activity.module';
import { AuthCoreModule } from '../auth/auth-core.module';
import { ChargersModule } from '../chargers/chargers.module';
import { APP_CONFIG, type AppConfig } from '../common/config/app-config';
import { EnergyModule } from '../energy/energy.module';
import { MailModule } from '../mail/mail.module';
import { ChargerBookingsController } from './charger-bookings.controller';
import { ReservationsController } from './reservations.controller';
import { ReservationsRepository } from './reservations.repository';
import { ReservationsService } from './reservations.service';
import { RESERVATIONS_CONFIG, type ReservationsConfig } from './reservations.tokens';

@Module({
  imports: [ChargersModule, EnergyModule, AuthCoreModule, ActivityModule, MailModule],
  controllers: [ReservationsController, ChargerBookingsController],
  providers: [
    {
      provide: RESERVATIONS_CONFIG,
      inject: [{ token: APP_CONFIG, optional: true }],
      useFactory: (config: AppConfig | undefined): ReservationsConfig => ({
        appUrl: config?.APP_URL ?? config?.CORS_ORIGIN[0] ?? '',
      }),
    },
    ReservationsRepository,
    ReservationsService,
  ],
  exports: [ReservationsService],
})
export class ReservationsModule {}
