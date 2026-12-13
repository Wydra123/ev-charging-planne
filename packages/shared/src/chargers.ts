import { z } from 'zod';

import { InstantSchema } from './primitives';

export const ChargerSchema = z.object({
  id: z.uuid(),
  code: z.string().min(1),
  name: z.string().min(1),
  city: z.string().min(1),
  address: z.string().min(1),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  powerKw: z.number().positive(),
});
export type Charger = z.infer<typeof ChargerSchema>;

export const ChargerNearSchema = ChargerSchema.extend({
  distanceKm: z.number().nonnegative(),
});
export type ChargerNear = z.infer<typeof ChargerNearSchema>;

const COORDINATES = /^(-?\d{1,3}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)$/;

export const ChargersQuerySchema = z.object({
  near: z
    .string()
    .regex(COORDINATES, { error: 'must be <lat>,<lng> in degrees, e.g. 51.5074,-0.1278' })
    .transform((value) => {
      const [lat = '', lng = ''] = value.split(',');
      return { lat: Number(lat), lng: Number(lng) };
    })
    .pipe(z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }))
    .optional(),
});

export const ChargerScreenSchema = z.object({
  chargerCode: z.string().min(1),
  code: z.string().regex(/^\d{4}$/),
  validUntil: InstantSchema,
});
export type ChargerScreen = z.infer<typeof ChargerScreenSchema>;
