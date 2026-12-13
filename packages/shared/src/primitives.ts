import { z } from 'zod';

export const InstantSchema = z.iso.datetime();

export const DateSchema = z.iso.date();

export const PercentSchema = z.number().nonnegative();

export const MIN_CHARGING_HOURS = 1;
export const MAX_CHARGING_HOURS = 6;

export const ChargingHoursSchema = z.number().int().min(MIN_CHARGING_HOURS).max(MAX_CHARGING_HOURS);
