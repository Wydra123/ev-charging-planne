import { z } from 'zod';

import { ChargingHoursSchema, DateSchema, InstantSchema, PercentSchema } from './primitives';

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

/** Clean share of one half-hour of the forecast (D-169). */
export const HalfHourShareSchema = z.object({
  /** Start of the half-hour; it ends 30 minutes later. */
  from: InstantSchema,
  /** Sum of the clean fuels' shares in this half-hour. */
  cleanShare: PercentSchema,
});
export type HalfHourShare = z.infer<typeof HalfHourShareSchema>;

export const DayMixSchema = z.object({
  date: DateSchema,
  /** Average share per fuel; empty when the day has no data at all (D-13). */
  fuels: z.partialRecord(FuelSchema, PercentSchema),
  /** Sum of the clean fuels' averages; `null` when the day has no data (D-13). */
  cleanShare: PercentSchema.nullable(),
  slotsAvailable: z.number().int().nonnegative(),
  slotsExpected: z.number().int().positive(),
  isComplete: z.boolean(),
  /**
   * The half-hours the day has data for, in time order (`slotsAvailable` of them); a half-hour
   * without a forecast is left out (D-169).
   */
  slots: z.array(HalfHourShareSchema),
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

/** Clean share of one half-hour of the forecast. */
export const CleanShareSlotSchema = z.object({
  from: InstantSchema,
  to: InstantSchema,
  /** Sum of the clean fuels' shares in this half-hour. */
  cleanShare: PercentSchema,
});
export type CleanShareSlot = z.infer<typeof CleanShareSlotSchema>;

/**
 * Response of `GET /api/energy/slots`: every half-hour a charging window could use (the same 48-hour
 * horizon as the best window, D-14), by time; gaps in the forecast stay gaps.
 */
export const EnergySlotsResponseSchema = z.object({
  generatedAt: InstantSchema,
  stale: z.boolean(),
  slots: z.array(CleanShareSlotSchema),
});
export type EnergySlotsResponse = z.infer<typeof EnergySlotsResponseSchema>;
