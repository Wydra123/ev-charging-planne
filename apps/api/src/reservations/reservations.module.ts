import { Module } from '@nestjs/common';

import { ActivityModule } from '../activity/activity.module';
import { AuthCoreModule } from '../auth/auth-core.module';
import { ChargersModule } from '../chargers/chargers.module';
import { EnergyModule } from '../energy/energy.module';
import { ChargerBookingsController } from './charger-bookings.controller';
import { ReservationsController } from './reservations.controller';
import { ReservationsRepository } from './reservations.repository';
import { ReservationsService } from './reservations.service';

@Module({
  // Energy for the cleanest free window of a charger (D-182); energy itself knows no reservations.
  imports: [ChargersModule, EnergyModule, AuthCoreModule, ActivityModule],
  controllers: [ReservationsController, ChargerBookingsController],
  providers: [ReservationsRepository, ReservationsService],
  // The CLI lists reservations through the service (D-05).
  exports: [ReservationsService],
})
export class ReservationsModule {}
