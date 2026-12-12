import { Module } from '@nestjs/common';

import { AdminModule } from './admin/admin.module';
import { AuthModule } from './auth/auth.module';
import { ChargersModule } from './chargers/chargers.module';
import { ClockModule } from './common/clock.module';
import { ConfigModule } from './common/config/config.module';
import { DatabaseModule } from './database/database.module';
import { EnergyModule } from './energy/energy.module';
import { HealthModule } from './health/health.module';
import { NoShowsModule } from './no-shows/no-shows.module';
import { RemindersModule } from './reminders/reminders.module';
import { ReservationsModule } from './reservations/reservations.module';
import { TrafficModule } from './traffic/traffic.module';

@Module({
  imports: [
    ConfigModule,
    ClockModule,
    DatabaseModule,
    HealthModule,
    EnergyModule,
    AuthModule,
    ChargersModule,
    ReservationsModule,
    RemindersModule,
    NoShowsModule,
    TrafficModule,
    AdminModule,
  ],
})
export class AppModule {}
