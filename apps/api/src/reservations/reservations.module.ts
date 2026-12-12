import { Module } from '@nestjs/common';

import { AuthCoreModule } from '../auth/auth-core.module';
import { ChargersModule } from '../chargers/chargers.module';
import { ChargerBookingsController } from './charger-bookings.controller';
import { ReservationsController } from './reservations.controller';
import { ReservationsRepository } from './reservations.repository';
import { ReservationsService } from './reservations.service';

@Module({
  imports: [ChargersModule, AuthCoreModule],
  controllers: [ReservationsController, ChargerBookingsController],
  providers: [ReservationsRepository, ReservationsService],
  // The CLI lists reservations through the service (D-05).
  exports: [ReservationsService],
})
export class ReservationsModule {}
