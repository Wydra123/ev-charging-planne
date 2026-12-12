import type { Charger, ChargerNear, ChargerScreen } from '@ev/shared';
import { Controller, Get, Header, HttpStatus, Param, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';

import { ApiErrorResponse } from '../common/errors/api-error-response.decorator';
import {
  ChargerDto,
  ChargerIdParamDto,
  ChargerListItemDto,
  ChargerScreenDto,
  ChargersQueryDto,
} from './charger.dto';
import { ChargersService } from './chargers.service';
import { CHARGER_NOT_FOUND, INVALID_CHARGER_ID, INVALID_NEAR } from './openapi-examples';

@ApiTags('chargers')
@Controller('chargers')
export class ChargersController {
  constructor(private readonly chargersService: ChargersService) {}

  /** All chargers, ordered by code (R-BE-3), or from the nearest to `near` (D-187). */
  @Get()
  @ApiQuery({
    name: 'near',
    required: false,
    schema: { type: 'string', pattern: '^-?\\d{1,3}(\\.\\d+)?,-?\\d{1,3}(\\.\\d+)?$' },
    example: '51.5074,-0.1278',
    description:
      'A point as `<lat>,<lng>` in degrees: the chargers come from the nearest, each with ' +
      '`distanceKm`. The point is not stored.',
  })
  @ApiOkResponse({
    type: ChargerListItemDto.Output,
    isArray: true,
    description: 'By code; with `near`, by distance and with `distanceKm`.',
  })
  @ApiErrorResponse(HttpStatus.BAD_REQUEST, '`near` is not a point.', INVALID_NEAR)
  list(@Query() query: ChargersQueryDto): Promise<Charger[] | ChargerNear[]> {
    return query.near ? this.chargersService.listNear(query.near) : this.chargersService.list();
  }

  @Get(':id')
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' } })
  @ApiOkResponse({ type: ChargerDto.Output })
  @ApiErrorResponse(HttpStatus.BAD_REQUEST, '`id` is not a UUID.', INVALID_CHARGER_ID)
  @ApiErrorResponse(HttpStatus.NOT_FOUND, 'No charger has this id.', CHARGER_NOT_FOUND)
  get(@Param() params: ChargerIdParamDto): Promise<Charger> {
    return this.chargersService.get(params.id);
  }

  /**
   * The charger's screen for the demo (D-199): a real charger would show the code itself, from the
   * same key. Public like the screen on site; the code only matters together with a reservation.
   */
  @Get(':id/screen')
  // A new code every 5 minutes: no cache may keep an old one.
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'The charger’s screen (demo)',
    description:
      'The 4-digit code a charger’s screen shows to confirm arrival (`POST ' +
      '/api/reservations/{id}/check-in`), changing every 5 minutes. There are no real chargers, ' +
      'so the demo shows the screen in the app.',
  })
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' } })
  @ApiOkResponse({ type: ChargerScreenDto.Output })
  @ApiErrorResponse(HttpStatus.BAD_REQUEST, '`id` is not a UUID.', INVALID_CHARGER_ID)
  @ApiErrorResponse(HttpStatus.NOT_FOUND, 'No charger has this id.', CHARGER_NOT_FOUND)
  screen(@Param() params: ChargerIdParamDto): Promise<ChargerScreen> {
    return this.chargersService.screen(params.id);
  }
}
