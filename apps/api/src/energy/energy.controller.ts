import {
  type BestWindowResponse,
  type EnergyMixResponse,
  type EnergySlotsResponse,
  MAX_CHARGING_HOURS,
  MIN_CHARGING_HOURS,
} from '@ev/shared';
import { Controller, Get, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiOkResponse,
  ApiQuery,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';

import { ErrorResponseDto } from '../common/errors/error-response.dto';
import { BestWindowQueryDto } from './best-window-query.dto';
import {
  BestWindowResponseDto,
  EnergyMixResponseDto,
  EnergySlotsResponseDto,
} from './energy-response.dto';
import { EnergyService } from './energy.service';

@ApiTags('energy')
@Controller('energy')
export class EnergyController {
  constructor(private readonly energyService: EnergyService) {}

  /** Generation mix for today, tomorrow and the day after in the UK (R-BE-1). */
  @Get('mix')
  @ApiOkResponse({ type: EnergyMixResponseDto.Output })
  @ApiServiceUnavailableResponse({
    type: ErrorResponseDto.Output,
    description: 'UPSTREAM_UNAVAILABLE: the Carbon Intensity API failed and nothing is cached.',
  })
  getMix(): Promise<EnergyMixResponse> {
    return this.energyService.getMix();
  }

  /** Clean share of every half-hour in the next 48 hours, for the forecast chart (D-183). */
  @Get('slots')
  @ApiOkResponse({ type: EnergySlotsResponseDto.Output })
  @ApiServiceUnavailableResponse({
    type: ErrorResponseDto.Output,
    description: 'UPSTREAM_UNAVAILABLE: the Carbon Intensity API failed and nothing is cached.',
  })
  getSlots(): Promise<EnergySlotsResponse> {
    return this.energyService.getCleanShareForecast();
  }

  /** Cleanest charging window of `hours` within the next 48 hours (R-BE-2). */
  @Get('best-window')
  // The DTO schema coerces the query string first, so the generated docs would only say "number".
  @ApiQuery({
    name: 'hours',
    schema: { type: 'integer', minimum: MIN_CHARGING_HOURS, maximum: MAX_CHARGING_HOURS },
    example: 3,
    description: 'Charging time in whole hours.',
  })
  @ApiOkResponse({ type: BestWindowResponseDto.Output })
  @ApiBadRequestResponse({
    type: ErrorResponseDto.Output,
    description: 'VALIDATION_ERROR: `hours` is not a whole number from 1 to 6.',
  })
  @ApiServiceUnavailableResponse({
    type: ErrorResponseDto.Output,
    description:
      'UPSTREAM_UNAVAILABLE: the Carbon Intensity API failed and nothing is cached; ' +
      'INSUFFICIENT_DATA: no window of that length fits the forecast.',
  })
  getBestWindow(@Query() query: BestWindowQueryDto): Promise<BestWindowResponse> {
    return this.energyService.getBestWindow(query.hours);
  }
}
