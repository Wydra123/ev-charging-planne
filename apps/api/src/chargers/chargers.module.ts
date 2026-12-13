import { Module } from '@nestjs/common';

import { ChargersController } from './chargers.controller';
import { ChargersRepository } from './chargers.repository';
import { ChargersService } from './chargers.service';

@Module({
  controllers: [ChargersController],
  providers: [ChargersRepository, ChargersService],
  exports: [ChargersService],
})
export class ChargersModule {}
