// Errors shown as examples in the OpenAPI document (ApiErrorResponse renders them like the API).
import { AdminOnlyError } from '../auth/auth.errors';
import { ReservationCancelledError } from '../reservations/domain/check-in.errors';
import { ReservationStartedError } from '../reservations/reservation-started.error';
import { AdminNotBlockableError, UserNotFoundError } from './admin-users.errors';
import { ActivityQueryDto, UserIdParamDto } from './admin.dto';
import { NotANoShowError } from './not-a-no-show.error';

export const ADMIN_ONLY = new AdminOnlyError();

/** A source the log does not have. */
export const INVALID_ACTIVITY_QUERY = ActivityQueryDto.schema.safeParse({ source: 'SMS' }).error;

export const NOT_A_NO_SHOW = new NotANoShowError('ACTIVE');

export const RESERVATION_ALREADY_CANCELLED = new ReservationCancelledError();
export const RESERVATION_STARTED = new ReservationStartedError(new Date('2026-12-10T10:00:00Z'));

export const ADMIN_NOT_BLOCKABLE = new AdminNotBlockableError();
export const USER_NOT_FOUND = new UserNotFoundError('0b6f6a3e-3c1d-4f7a-9a51-2f4d8c9e7b10');
export const INVALID_USER_ID = UserIdParamDto.schema.safeParse({ id: '42' }).error;
