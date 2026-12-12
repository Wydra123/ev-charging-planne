import { z } from 'zod';

import { InstantSchema } from './primitives';

/** A charging station (R-BE-3); returned by `GET /api/chargers` and `GET /api/chargers/:id`. */
export const ChargerSchema = z.object({
  id: z.uuid(),
  /** Short unique code used by people and the CLI, e.g. `LDN-01`. */
  code: z.string().min(1),
  name: z.string().min(1),
  city: z.string().min(1),
  address: z.string().min(1),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  powerKw: z.number().positive(),
});
export type Charger = z.infer<typeof ChargerSchema>;

/** A charger in `GET /api/chargers?near=…`: with its distance from that point (D-187). */
export const ChargerNearSchema = ChargerSchema.extend({
  /** Great-circle distance in kilometres, rounded to 0.1 km. */
  distanceKm: z.number().nonnegative(),
});
export type ChargerNear = z.infer<typeof ChargerNearSchema>;

const COORDINATES = /^(-?\d{1,3}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)$/;

/**
 * Query of `GET /api/chargers`: `near=<lat>,<lng>` in degrees (e.g. `51.5074,-0.1278`) sorts the
 * chargers by distance from that point (D-187). The point is only used for sorting, never stored.
 */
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
export type ChargersQuery = z.infer<typeof ChargersQuerySchema>;

/**
 * `GET /api/chargers/:id/screen`: what the charger's screen shows now (D-199) — the 4-digit code
 * that confirms arrival (D-149) and when it changes. There are no real chargers, so the demo shows
 * the screen in the app.
 */
export const ChargerScreenSchema = z.object({
  /** The charger's code, e.g. `LDN-01`, as its screen shows it. */
  chargerCode: z.string().min(1),
  code: z.string().regex(/^\d{4}$/),
  /** When the next code replaces this one (every 5 minutes). */
  validUntil: InstantSchema,
});
export type ChargerScreen = z.infer<typeof ChargerScreenSchema>;
