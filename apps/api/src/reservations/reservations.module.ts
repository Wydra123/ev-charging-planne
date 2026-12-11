import { Module } from '@nestjs/common';

import { ChargersModule } from '../chargers/chargers.module';
import { ChargerBookingsController } from './charger-bookings.controller';
import { ReservationsController } from './reservations.controller';
import { ReservationsRepository } from './reservations.repository';
import { ReservationsService } from './reservations.service';

@Module({
  imports: [ChargersModule],
  controllers: [ReservationsController, ChargerBookingsController],
  providers: [ReservationsRepository, ReservationsService],
})
export class ReservationsModule {}
