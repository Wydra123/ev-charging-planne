import { z } from 'zod';

/** Fuel types reported by the Carbon Intensity API, in the order the API returns them. */
export const FUELS = [
  'biomass',
  'coal',
  'imports',
  'gas',
  'nuclear',
  'other',
  'hydro',
  'solar',
  'wind',
] as const;

export const FuelSchema = z.enum(FUELS);
export type Fuel = z.infer<typeof FuelSchema>;

/** Fuels counted as clean energy (R-DATA-3). The clean share is the sum of their percentages. */
export const CLEAN_FUELS = [
  'biomass',
  'nuclear',
  'hydro',
  'wind',
  'solar',
] as const satisfies readonly Fuel[];

/** Allowed charging window and reservation length, in whole hours (R-BE-2, D-21). */
export const MIN_CHARGING_HOURS = 1;
export const MAX_CHARGING_HOURS = 6;

/** UTC instant in ISO 8601; offsets other than `Z` are rejected (D-32). */
const InstantSchema = z.iso.datetime();
/** Calendar date `YYYY-MM-DD`; for energy days it is the date in Europe/London (D-10). */
const DateSchema = z.iso.date();
/** Percentage share of generation. Sums may slightly exceed 100 because the API rounds (D-12). */
const PercentSchema = z.number().nonnegative();

export const DayMixSchema = z.object({
  date: DateSchema,
  /** Average share per fuel; empty when the day has no data at all (D-13). */
  fuels: z.partialRecord(FuelSchema, PercentSchema),
  /** Sum of the clean fuels' averages; `null` when the day has no data (D-13). */
  cleanShare: PercentSchema.nullable(),
  slotsAvailable: z.number().int().nonnegative(),
  slotsExpected: z.number().int().positive(),
  isComplete: z.boolean(),
});
export type DayMix = z.infer<typeof DayMixSchema>;

/** Response of `GET /api/energy/mix`: today, tomorrow and the day after in Europe/London. */
export const EnergyMixResponseSchema = z.object({
  /** When the data was fetched from the Carbon Intensity API (D-17). */
  generatedAt: InstantSchema,
  /** `true` when the API was unavailable and cached data is served (D-16). */
  stale: z.boolean(),
  /** Day with the highest clean share among days with data; `null` when no day has data. */
  cleanestDate: DateSchema.nullable(),
  days: z.array(DayMixSchema).length(3),
});
export type EnergyMixResponse = z.infer<typeof EnergyMixResponseSchema>;

const ChargingHoursSchema = z.number().int().min(MIN_CHARGING_HOURS).max(MAX_CHARGING_HOURS);

/** Query of `GET /api/energy/best-window`; `hours` arrives as a string in the URL. */
export const BestWindowQuerySchema = z.object({
  hours: z.coerce.number().pipe(ChargingHoursSchema),
});
export type BestWindowQuery = z.infer<typeof BestWindowQuerySchema>;

export const ChargingWindowSchema = z.object({
  start: InstantSchema,
  end: InstantSchema,
  hours: ChargingHoursSchema,
  /** Average clean share over the window's half-hour slots. */
  cleanShare: PercentSchema,
});
export type ChargingWindow = z.infer<typeof ChargingWindowSchema>;

/**
 * Response of `GET /api/energy/best-window`. When no window fits the forecast the API answers
 * `503 INSUFFICIENT_DATA` instead of returning an empty window (D-15).
 */
export const BestWindowResponseSchema = z.object({
  generatedAt: InstantSchema,
  stale: z.boolean(),
  window: ChargingWindowSchema,
});
export type BestWindowResponse = z.infer<typeof BestWindowResponseSchema>;
