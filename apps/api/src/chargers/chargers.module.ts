import { Module } from '@nestjs/common';

import { ChargersController } from './chargers.controller';
import { ChargersRepository } from './chargers.repository';
import { ChargersService } from './chargers.service';

@Module({
  controllers: [ChargersController],
  providers: [ChargersRepository, ChargersService],
  // Reservations need the charger they are for.
  exports: [ChargersService],
})
export class ChargersModule {}
