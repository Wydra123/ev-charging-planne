import type { BestWindowResponse, EnergyMixResponse } from '@ev/shared';
import { Controller, Get, Query } from '@nestjs/common';

import { BestWindowQueryDto } from './best-window-query.dto';
import { EnergyService } from './energy.service';

@Controller('energy')
export class EnergyController {
  constructor(private readonly energyService: EnergyService) {}

  /** Generation mix for today, tomorrow and the day after in the UK (R-BE-1). */
  @Get('mix')
  getMix(): Promise<EnergyMixResponse> {
    return this.energyService.getMix();
  }

  /** Cleanest charging window of `hours` within the next 48 hours (R-BE-2). */
  @Get('best-window')
  getBestWindow(@Query() query: BestWindowQueryDto): Promise<BestWindowResponse> {
    return this.energyService.getBestWindow(query.hours);
  }
}
