import { z } from 'zod';

/** UTC instant in ISO 8601; offsets other than `Z` are rejected (D-32). */
export const InstantSchema = z.iso.datetime();

/** Calendar date `YYYY-MM-DD`; for energy days it is the date in Europe/London (D-10). */
export const DateSchema = z.iso.date();

/** Percentage share of generation. Sums may slightly exceed 100 because the API rounds (D-12). */
export const PercentSchema = z.number().nonnegative();

/** Allowed charging window and reservation length, in whole hours (R-BE-2, D-21). */
export const MIN_CHARGING_HOURS = 1;
export const MAX_CHARGING_HOURS = 6;

/** Charging time in whole hours, 1–6. */
export const ChargingHoursSchema = z.number().int().min(MIN_CHARGING_HOURS).max(MAX_CHARGING_HOURS);
