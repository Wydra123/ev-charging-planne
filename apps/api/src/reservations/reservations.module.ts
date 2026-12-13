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
  // Energy for the cleanest free window of a charger (D-182); energy itself knows no reservations.
  // Mail for the e-mail sent right after booking (D-225).
  imports: [ChargersModule, EnergyModule, AuthCoreModule, ActivityModule, MailModule],
  controllers: [ReservationsController, ChargerBookingsController],
  providers: [
    {
      provide: RESERVATIONS_CONFIG,
      // The CLI has no HTTP config; its mailer only logs, so the link does not matter there.
      inject: [{ token: APP_CONFIG, optional: true }],
      useFactory: (config: AppConfig | undefined): ReservationsConfig => ({
        appUrl: config?.APP_URL ?? config?.CORS_ORIGIN[0] ?? '',
      }),
    },
    ReservationsRepository,
    ReservationsService,
  ],
  // The CLI lists reservations through the service (D-05).
  exports: [ReservationsService],
})
export class ReservationsModule {}
