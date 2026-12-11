import type { Charger } from '@ev/shared';
import { Controller, Get, HttpStatus, Param } from '@nestjs/common';
import { ApiOkResponse, ApiParam, ApiTags } from '@nestjs/swagger';

import { ApiErrorResponse } from '../common/errors/api-error-response.decorator';
import { ChargerDto, ChargerIdParamDto } from './charger.dto';
import { ChargersService } from './chargers.service';
import { CHARGER_NOT_FOUND, INVALID_CHARGER_ID } from './openapi-examples';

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
  @ApiErrorResponse(HttpStatus.BAD_REQUEST, '`id` is not a UUID.', INVALID_CHARGER_ID)
  @ApiErrorResponse(HttpStatus.NOT_FOUND, 'No charger has this id.', CHARGER_NOT_FOUND)
  get(@Param() params: ChargerIdParamDto): Promise<Charger> {
    return this.chargersService.get(params.id);
  }
}
