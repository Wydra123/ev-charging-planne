import { type Booking, MAX_BOOKINGS_RANGE_DAYS } from '@ev/shared';
import { Controller, Get, HttpStatus, Param, Query } from '@nestjs/common';
import { ApiOkResponse, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';

import { ChargerIdParamDto } from '../chargers/charger.dto';
import { CHARGER_NOT_FOUND } from '../chargers/openapi-examples';
import { ApiClientIdHeader } from '../common/client-id/api-client-id-header.decorator';
import { OptionalClientId } from '../common/client-id/client-id.decorator';
import { ApiErrorResponse } from '../common/errors/api-error-response.decorator';
import { INVALID_BOOKINGS_QUERY, MISSING_CLIENT_ID } from './openapi-examples';
import { BookingDto, BookingsQueryDto } from './reservation.dto';
import { ReservationsService } from './reservations.service';

/**
 * Busy times of a charger. Lives with reservations (its data) under the chargers path: reservations
 * already depend on chargers, so the chargers module cannot depend back on them.
 */
@ApiTags('chargers')
@Controller('chargers')
export class ChargerBookingsController {
  constructor(private readonly reservationsService: ReservationsService) {}

  /** Active reservations overlapping `[from, to)`, as ranges only (R-FE-5, D-25). */
  @Get(':id/bookings')
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' } })
  @ApiQuery({ name: 'from', schema: { type: 'string', format: 'date-time' } })
  @ApiQuery({
    name: 'to',
    schema: { type: 'string', format: 'date-time' },
    description: `After \`from\`, at most ${MAX_BOOKINGS_RANGE_DAYS} days later.`,
  })
  @ApiClientIdHeader(false, 'Optional; marks the caller’s own reservations with `mine: true`.')
  @ApiOkResponse({ type: BookingDto.Output, isArray: true })
  @ApiErrorResponse(
    HttpStatus.BAD_REQUEST,
    'Bad `id`, `from` or `to`, or an X-Client-Id that is not a UUID v4.',
    INVALID_BOOKINGS_QUERY,
    MISSING_CLIENT_ID,
  )
  @ApiErrorResponse(HttpStatus.NOT_FOUND, 'No charger has this id.', CHARGER_NOT_FOUND)
  list(
    @Param() params: ChargerIdParamDto,
    @Query() query: BookingsQueryDto,
    @OptionalClientId() clientId: string | undefined,
  ): Promise<Booking[]> {
    return this.reservationsService.listBookings(params.id, query, clientId);
  }
}
