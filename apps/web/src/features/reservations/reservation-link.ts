import { ChargingHoursSchema, InstantSchema } from '@ev/shared';
import { z } from 'zod';

import { bookableDays, startSlots, ukDate } from './start-slots';

/** What another page may fill the reservation form in with, e.g. the cleanest window. */
export interface ReservationLink {
  /** Instant of the start, ISO 8601 UTC. */
  start?: string;
  hours?: number;
}

/**
 * The address of the form filled in with `link`: `/reservations/new?start=…&hours=3`. An instant
 * says the same in every time zone, so the link means one term wherever it is opened.
 */
export function reservationPath(link: ReservationLink): string {
  const params = new URLSearchParams();
  if (link.start) {
    params.set('start', link.start);
  }
  if (link.hours !== undefined) {
    params.set('hours', String(link.hours));
  }
  const search = params.toString();
  return search ? `/reservations/new?${search}` : '/reservations/new';
}

// Each parameter on its own: a wrong one is left out and the other one still fills the form in.
const LinkSchema = z.object({
  start: InstantSchema.optional().catch(undefined),
  hours: z.coerce.number().pipe(ChargingHoursSchema).optional().catch(undefined),
});

/** The form's first values from the address, in the form's own terms. */
export interface Prefill {
  /** The UK day of the start; empty when it cannot be booked. */
  date: string;
  /** One of the day's starts (`startSlots`); empty when the link has none or it is gone. */
  start: string;
  hours: number | undefined;
  /** The link named a start the API would refuse: in the past, too far ahead or off the half-hour. */
  startUnavailable: boolean;
}

/**
 * Reads `?start=&hours=` (from `reservationPath`). The start becomes the UK day and one of its
 * half-hours, if a reservation can still start then; otherwise only the day stays, when it can be
 * booked, and the visitor picks another time.
 */
export function prefillFrom(params: URLSearchParams, now: number): Prefill {
  const link = LinkSchema.parse({
    start: params.get('start') ?? undefined,
    hours: params.get('hours') ?? undefined,
  });
  if (!link.start) {
    return { date: '', start: '', hours: link.hours, startUnavailable: false };
  }

  const instant = Date.parse(link.start);
  const date = ukDate(instant);
  const slot = startSlots(date, now).find((option) => Date.parse(option.start) === instant);
  if (slot?.available) {
    return { date, start: slot.start, hours: link.hours, startUnavailable: false };
  }
  const { first, last } = bookableDays(now);
  return {
    date: date >= first && date <= last ? date : '',
    start: '',
    hours: link.hours,
    startUnavailable: true,
  };
}
