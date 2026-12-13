import { z } from 'zod';

import { ChargingHoursSchema, DateSchema, InstantSchema, PercentSchema } from './primitives';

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

export const CLEAN_FUELS = [
  'biomass',
  'nuclear',
  'hydro',
  'wind',
  'solar',
] as const satisfies readonly Fuel[];

export const HalfHourShareSchema = z.object({
  from: InstantSchema,
  cleanShare: PercentSchema,
});
export type HalfHourShare = z.infer<typeof HalfHourShareSchema>;

export const DayMixSchema = z.object({
  date: DateSchema,
  fuels: z.partialRecord(FuelSchema, PercentSchema),
  cleanShare: PercentSchema.nullable(),
  slotsAvailable: z.number().int().nonnegative(),
  slotsExpected: z.number().int().positive(),
  isComplete: z.boolean(),
  slots: z.array(HalfHourShareSchema),
});
export type DayMix = z.infer<typeof DayMixSchema>;

export const EnergyMixResponseSchema = z.object({
  generatedAt: InstantSchema,
  stale: z.boolean(),
  cleanestDate: DateSchema.nullable(),
  days: z.array(DayMixSchema).length(3),
});
export type EnergyMixResponse = z.infer<typeof EnergyMixResponseSchema>;

export const BestWindowQuerySchema = z.object({
  hours: z.coerce.number().pipe(ChargingHoursSchema),
});

export const ChargingWindowSchema = z.object({
  start: InstantSchema,
  end: InstantSchema,
  hours: ChargingHoursSchema,
  cleanShare: PercentSchema,
});
export type ChargingWindow = z.infer<typeof ChargingWindowSchema>;

export const BestWindowResponseSchema = z.object({
  generatedAt: InstantSchema,
  stale: z.boolean(),
  window: ChargingWindowSchema,
});
export type BestWindowResponse = z.infer<typeof BestWindowResponseSchema>;

export const CleanShareSlotSchema = z.object({
  from: InstantSchema,
  to: InstantSchema,
  cleanShare: PercentSchema,
});
export type CleanShareSlot = z.infer<typeof CleanShareSlotSchema>;

export const EnergySlotsResponseSchema = z.object({
  generatedAt: InstantSchema,
  stale: z.boolean(),
  slots: z.array(CleanShareSlotSchema),
});
export type EnergySlotsResponse = z.infer<typeof EnergySlotsResponseSchema>;
