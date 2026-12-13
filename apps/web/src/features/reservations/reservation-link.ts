import { ChargingHoursSchema, InstantSchema } from '@ev/shared';
import { z } from 'zod';

import { bookableDays, startSlots, ukDate } from './start-slots';

export interface ReservationLink {
  start?: string;
  hours?: number;
}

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

const LinkSchema = z.object({
  start: InstantSchema.optional().catch(undefined),
  hours: z.coerce.number().pipe(ChargingHoursSchema).optional().catch(undefined),
});

export interface Prefill {
  date: string;
  start: string;
  hours: number | undefined;
  startUnavailable: boolean;
}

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
