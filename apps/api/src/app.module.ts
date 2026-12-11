import { Module } from '@nestjs/common';

import { ChargersModule } from './chargers/chargers.module';
import { ClockModule } from './common/clock.module';
import { ConfigModule } from './common/config/config.module';
import { DatabaseModule } from './database/database.module';
import { EnergyModule } from './energy/energy.module';
import { HealthModule } from './health/health.module';
import { ReservationsModule } from './reservations/reservations.module';

@Module({
  imports: [
    ConfigModule,
    ClockModule,
    DatabaseModule,
    HealthModule,
    EnergyModule,
    ChargersModule,
    ReservationsModule,
  ],
})
export class AppModule {}
