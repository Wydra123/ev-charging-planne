// Errors and bodies shown as examples in the OpenAPI document (ApiErrorResponse renders the errors
// like the API does). Times are fixed, so the document does not change between builds.
import type { CheckInRequest, CreateReservationRequest, UpdateReminderRequest } from '@ev/shared';

import { EXAMPLE_CHARGER_ID } from '../chargers/openapi-examples';
import { BestWindowQueryDto } from '../energy/best-window-query.dto';
import {
  CheckInClosedError,
  CheckInNotOpenError,
  InvalidChargerCodeError,
  ReservationCancelledError,
  TooFarFromChargerError,
  TooManyCodeAttemptsError,
} from './domain/check-in.errors';
import {
  InvalidDurationError,
  InvalidStartAlignmentError,
  ReservationInPastError,
  ReservationTooFarError,
} from './domain/reservation-rule.errors';
import { MAX_DAYS_AHEAD, RESERVATION_SLOT_MINUTES } from './domain/validate-reservation';
import { ReservationNotFoundError } from './reservation-not-found.error';
import { ReservationStartedError } from './reservation-started.error';
import { ReservationsBlockedError } from './reservations-blocked.error';
import {
  BookingsQueryDto,
  CheckInRequestDto,
  CreateReservationRequestDto,
  ReservationIdParamDto,
  UpdateReminderRequestDto,
} from './reservation.dto';
import { SlotTakenError } from './slot-taken.error';

const EXAMPLE_RESERVATION_ID = '9d1c7e52-0b3a-4f6e-8a2d-5c4b3a2f1e0d';

export const CREATE_RESERVATION_EXAMPLE: CreateReservationRequest = {
  chargerId: EXAMPLE_CHARGER_ID,
  start: '2027-01-10T10:00:00.000Z',
  hours: 2,
};

/** `start` without `Z` (D-32). */
export const INVALID_RESERVATION_BODY = CreateReservationRequestDto.schema.safeParse({
  ...CREATE_RESERVATION_EXAMPLE,
  start: '2027-01-10T10:00:00',
}).error;

export const INVALID_RESERVATION_ID = ReservationIdParamDto.schema.safeParse({ id: '42' }).error;

export const REMINDER_OFF_EXAMPLE: UpdateReminderRequest = { remind: false };

/** `remind` as text. */
export const INVALID_REMINDER_BODY = UpdateReminderRequestDto.schema.safeParse({
  remind: 'no',
}).error;

/** `to` equal to `from`. */
export const INVALID_BOOKINGS_QUERY = BookingsQueryDto.schema.safeParse({
  from: '2027-01-10T00:00:00.000Z',
  to: '2027-01-10T00:00:00.000Z',
}).error;

/** Seven hours, more than a charging window may last. */
export const INVALID_BEST_WINDOW_QUERY = BestWindowQueryDto.schema.safeParse({ hours: '7' }).error;

export const SLOT_TAKEN = new SlotTakenError({
  start: new Date('2027-01-10T09:00:00.000Z'),
  end: new Date('2027-01-10T11:00:00.000Z'),
});

export const RULE_VIOLATIONS = [
  new InvalidDurationError(7),
  new InvalidStartAlignmentError(new Date('2027-01-10T10:15:00.000Z'), RESERVATION_SLOT_MINUTES),
  new ReservationInPastError(new Date('2027-01-09T10:00:00.000Z')),
  new ReservationTooFarError(
    new Date('2027-03-01T10:00:00.000Z'),
    new Date('2027-02-09T10:00:00.000Z'),
    MAX_DAYS_AHEAD,
  ),
];

export const RESERVATION_NOT_FOUND = new ReservationNotFoundError(EXAMPLE_RESERVATION_ID);

export const RESERVATION_STARTED = new ReservationStartedError(
  new Date('2027-01-10T10:00:00.000Z'),
);

export const CHECK_IN_LOCATION_EXAMPLE: CheckInRequest = {
  location: { lat: 51.5309, lng: -0.1236 },
};

export const CHECK_IN_CODE_EXAMPLE: CheckInRequest = { code: '4821' };

/** A code of three digits. */
export const INVALID_CHECK_IN_BODY = CheckInRequestDto.schema.safeParse({ code: '482' }).error;

export const CHECK_IN_CONFLICTS = [
  new ReservationCancelledError(),
  new CheckInNotOpenError(new Date('2027-01-10T09:45:00.000Z')),
  new CheckInClosedError(new Date('2027-01-10T10:15:00.000Z')),
];

export const CHECK_IN_REFUSALS = [new TooFarFromChargerError(2300), new InvalidChargerCodeError(4)];

export const TOO_MANY_CODE_ATTEMPTS = new TooManyCodeAttemptsError();

export const RESERVATIONS_BLOCKED = new ReservationsBlockedError(
  new Date('2027-01-17T19:20:00.000Z'),
);
