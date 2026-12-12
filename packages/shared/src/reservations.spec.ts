import { describe, expect, it } from 'vitest';

import {
  BookingSchema,
  BookingsQuerySchema,
  CheckInRequestSchema,
  CreateReservationRequestSchema,
  ReservationSchema,
  UpdateReminderRequestSchema,
  type CreateReservationRequest,
  type Reservation,
} from './reservations';

const request: CreateReservationRequest = {
  chargerId: '3f2b8c1e-6a4d-4e8f-9b7a-2c5d1e0f4a6b',
  start: '2026-12-10T03:00:00Z',
  hours: 3,
};

const reservation: Reservation = {
  id: '9d1c7e52-0b3a-4f6e-8a2d-5c4b3a2f1e0d',
  charger: {
    id: '3f2b8c1e-6a4d-4e8f-9b7a-2c5d1e0f4a6b',
    code: 'LDN-01',
    name: 'King’s Cross Rapid',
    city: 'London',
  },
  start: '2026-12-10T03:00:00.000Z',
  end: '2026-12-10T06:00:00.000Z',
  status: 'ACTIVE',
  createdAt: '2026-12-09T13:40:00.000Z',
  cancelledAt: null,
  remindAt: '2026-12-10T02:00:00.000Z',
  reminderSentAt: null,
  checkedInAt: null,
};

describe('CreateReservationRequestSchema', () => {
  it('accepts a request, with or without the reminder choice', () => {
    expect(CreateReservationRequestSchema.parse(request)).toEqual(request);
    expect(CreateReservationRequestSchema.parse({ ...request, remind: false })).toEqual({
      ...request,
      remind: false,
    });
  });

  // Booking rules are checked by the API with their own 422 codes, not by this schema (D-21, D-31).
  it.each([0, 7, 1.5])('leaves hours = %s to the API rules', (hours) => {
    expect(CreateReservationRequestSchema.safeParse({ ...request, hours }).success).toBe(true);
  });

  it.each([
    ['a charger id that is not a UUID', { chargerId: 'LDN-01' }],
    ['a start with an offset instead of Z (D-32)', { start: '2026-12-10T03:00:00+01:00' }],
    ['a start without time', { start: '2026-12-10' }],
    ['hours as a string', { hours: '3' }],
    ['missing hours', { hours: undefined }],
    ['remind as a string', { remind: 'yes' }],
  ])('rejects %s', (_case, change) => {
    expect(CreateReservationRequestSchema.safeParse({ ...request, ...change }).success).toBe(false);
  });
});

describe('ReservationSchema', () => {
  it('accepts an active reservation with the charger summary', () => {
    expect(ReservationSchema.parse(reservation)).toEqual(reservation);
  });

  it('accepts a cancelled reservation', () => {
    const cancelled = {
      ...reservation,
      status: 'CANCELLED',
      cancelledAt: '2026-12-09T14:00:00.000Z',
    };

    expect(ReservationSchema.parse(cancelled)).toEqual(cancelled);
  });

  it('accepts a no-show', () => {
    expect(ReservationSchema.parse({ ...reservation, status: 'NO_SHOW' })).toMatchObject({
      status: 'NO_SHOW',
    });
  });

  it('rejects an unknown status', () => {
    expect(ReservationSchema.safeParse({ ...reservation, status: 'PENDING' }).success).toBe(false);
  });

  it('accepts a reservation without a reminder and one whose reminder went out', () => {
    expect(ReservationSchema.safeParse({ ...reservation, remindAt: null }).success).toBe(true);
    expect(
      ReservationSchema.safeParse({ ...reservation, reminderSentAt: '2026-12-10T02:05:00.000Z' })
        .success,
    ).toBe(true);
  });
});

describe('UpdateReminderRequestSchema', () => {
  it('accepts the reminder on or off and nothing else', () => {
    expect(UpdateReminderRequestSchema.parse({ remind: false })).toEqual({ remind: false });
    expect(UpdateReminderRequestSchema.safeParse({}).success).toBe(false);
    expect(UpdateReminderRequestSchema.safeParse({ remind: true, at: 'now' }).success).toBe(false);
  });
});

describe('CheckInRequestSchema', () => {
  it('accepts a location or a 4-digit code', () => {
    const location = { location: { lat: 51.5308, lng: -0.1238 } };
    const code = { code: '0482' };

    expect(CheckInRequestSchema.parse(location)).toEqual(location);
    expect(CheckInRequestSchema.parse(code)).toEqual(code);
  });

  it.each([
    ['a code of 3 digits', { code: '482' }],
    ['a code with letters', { code: '48a2' }],
    ['a code as a number', { code: 4821 }],
    ['a latitude off the Earth', { location: { lat: 91, lng: 0 } }],
    ['a location without longitude', { location: { lat: 51.5 } }],
    ['both at once', { code: '4821', location: { lat: 51.5, lng: 0 } }],
    ['neither', {}],
    ['anything else', { qr: '4821' }],
  ])('rejects %s', (_case, body) => {
    expect(CheckInRequestSchema.safeParse(body).success).toBe(false);
  });
});

describe('BookingSchema', () => {
  it('accepts a busy interval and rejects one without the mine flag', () => {
    const booking = { start: '2026-12-10T03:00:00Z', end: '2026-12-10T06:00:00Z', mine: true };

    expect(BookingSchema.parse(booking)).toEqual(booking);
    expect(BookingSchema.safeParse({ start: booking.start, end: booking.end }).success).toBe(false);
  });
});

describe('BookingsQuerySchema', () => {
  it('accepts a window of up to 31 days', () => {
    const query = { from: '2027-01-01T00:00:00Z', to: '2027-02-01T00:00:00Z' };

    expect(BookingsQuerySchema.parse(query)).toEqual(query);
  });

  it.each([
    ['to equal to from', '2027-01-10T00:00:00Z', '2027-01-10T00:00:00Z', 'must be after from'],
    ['to before from', '2027-01-10T00:00:00Z', '2027-01-09T00:00:00Z', 'must be after from'],
    [
      'a window longer than 31 days',
      '2027-01-01T00:00:00Z',
      '2027-02-01T00:30:00Z',
      'must be at most 31 days after from',
    ],
  ])('rejects %s', (_case, from, to, message) => {
    const result = BookingsQuerySchema.safeParse({ from, to });

    expect(result.error?.issues).toEqual([expect.objectContaining({ path: ['to'], message })]);
  });

  it.each([
    ['a missing to', { from: '2027-01-01T00:00:00Z' }],
    ['a time without Z', { from: '2027-01-01T00:00:00', to: '2027-01-02T00:00:00Z' }],
  ])('rejects %s', (_case, query) => {
    expect(BookingsQuerySchema.safeParse(query).success).toBe(false);
  });
});
