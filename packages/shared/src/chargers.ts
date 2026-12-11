import { z } from 'zod';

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
