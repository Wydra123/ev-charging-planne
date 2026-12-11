import { Module } from '@nestjs/common';

import { ChargersModule } from './chargers/chargers.module';
import { ClockModule } from './common/clock.module';
import { ConfigModule } from './common/config/config.module';
import { DatabaseModule } from './database/database.module';
import { EnergyModule } from './energy/energy.module';
import { HealthModule } from './health/health.module';

@Module({
  imports: [ConfigModule, ClockModule, DatabaseModule, HealthModule, EnergyModule, ChargersModule],
})
export class AppModule {}
