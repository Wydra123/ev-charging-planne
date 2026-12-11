import { Module } from '@nestjs/common';

import { CarbonIntensityClient } from './carbon-intensity.client';
import { EnergyController } from './energy.controller';
import { EnergyService } from './energy.service';

@Module({
  controllers: [EnergyController],
  providers: [
    // A factory, because the client is a plain class with optional constructor options, not a Nest
    // provider; tests replace it with a stub through the same token.
    { provide: CarbonIntensityClient, useFactory: () => new CarbonIntensityClient() },
    EnergyService,
  ],
  exports: [EnergyService],
})
export class EnergyModule {}
