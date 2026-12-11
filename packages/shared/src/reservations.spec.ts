import { describe, expect, it } from 'vitest';

import {
  BookingSchema,
  type CreateReservationRequest,
  CreateReservationRequestSchema,
  type Reservation,
  ReservationSchema,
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
};

describe('CreateReservationRequestSchema', () => {
  it('accepts a request', () => {
    expect(CreateReservationRequestSchema.parse(request)).toEqual(request);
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

  it('rejects an unknown status', () => {
    expect(ReservationSchema.safeParse({ ...reservation, status: 'PENDING' }).success).toBe(false);
  });
});

describe('BookingSchema', () => {
  it('accepts a busy interval and rejects one without the mine flag', () => {
    const booking = { start: '2026-12-10T03:00:00Z', end: '2026-12-10T06:00:00Z', mine: true };

    expect(BookingSchema.parse(booking)).toEqual(booking);
    expect(BookingSchema.safeParse({ start: booking.start, end: booking.end }).success).toBe(false);
  });
});
