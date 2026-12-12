import { type Booking, MAX_BOOKINGS_RANGE_DAYS, type Me } from '@ev/shared';
import { Controller, Get, HttpStatus, Param, Query, UseGuards } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';

import { OptionalCurrentUser } from '../auth/current-user.decorator';
import { OptionalSessionGuard } from '../auth/session.guard';
import { ChargerIdParamDto } from '../chargers/charger.dto';
import { CHARGER_NOT_FOUND } from '../chargers/openapi-examples';
import { ApiErrorResponse } from '../common/errors/api-error-response.decorator';
import { INVALID_BOOKINGS_QUERY } from './openapi-examples';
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
  @UseGuards(OptionalSessionGuard)
  // Public, with an optional session: `{}` lets the request go without the `ev_session` cookie.
  @ApiOperation({
    security: [{}, { cookie: [] }],
    description: 'Signed in, the caller’s own reservations have `mine: true`.',
  })
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' } })
  @ApiQuery({ name: 'from', schema: { type: 'string', format: 'date-time' } })
  @ApiQuery({
    name: 'to',
    schema: { type: 'string', format: 'date-time' },
    description: `After \`from\`, at most ${MAX_BOOKINGS_RANGE_DAYS} days later.`,
  })
  @ApiOkResponse({ type: BookingDto.Output, isArray: true })
  @ApiErrorResponse(HttpStatus.BAD_REQUEST, 'Bad `id`, `from` or `to`.', INVALID_BOOKINGS_QUERY)
  @ApiErrorResponse(HttpStatus.NOT_FOUND, 'No charger has this id.', CHARGER_NOT_FOUND)
  list(
    @Param() params: ChargerIdParamDto,
    @Query() query: BookingsQueryDto,
    @OptionalCurrentUser() user: Me | undefined,
  ): Promise<Booking[]> {
    return this.reservationsService.listBookings(params.id, query, user?.id);
  }
}
