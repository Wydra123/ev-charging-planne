import { Module } from '@nestjs/common';

import { CarbonIntensityClient } from './carbon-intensity.client';
import { EnergyController } from './energy.controller';
import { EnergyService } from './energy.service';

@Module({
  controllers: [EnergyController],
  providers: [
    { provide: CarbonIntensityClient, useFactory: () => new CarbonIntensityClient() },
    EnergyService,
  ],
  exports: [EnergyService],
})
export class EnergyModule {}
