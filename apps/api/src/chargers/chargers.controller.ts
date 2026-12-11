import type { Charger } from '@ev/shared';
import { Controller, Get, Param } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';

import { ErrorResponseDto } from '../common/errors/error-response.dto';
import { ChargerDto, ChargerIdParamDto } from './charger.dto';
import { ChargersService } from './chargers.service';

@ApiTags('chargers')
@Controller('chargers')
export class ChargersController {
  constructor(private readonly chargersService: ChargersService) {}

  /** All chargers, ordered by code (R-BE-3). */
  @Get()
  @ApiOkResponse({ type: ChargerDto.Output, isArray: true })
  list(): Promise<Charger[]> {
    return this.chargersService.list();
  }

  @Get(':id')
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' } })
  @ApiOkResponse({ type: ChargerDto.Output })
  @ApiBadRequestResponse({
    type: ErrorResponseDto.Output,
    description: 'VALIDATION_ERROR: `id` is not a UUID.',
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto.Output,
    description: 'NOT_FOUND: no charger has this id.',
  })
  get(@Param() params: ChargerIdParamDto): Promise<Charger> {
    return this.chargersService.get(params.id);
  }
}
