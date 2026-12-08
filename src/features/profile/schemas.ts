import { z } from 'zod';

import { todayIso } from './places';

// Error strings are i18n keys; screens translate them.
export const handleSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_]{3,20}$/, 'profile.errors.handle');

/** True when YYYY-MM-DD names a day that exists (no 30 February). */
export function isRealDate(v: string): boolean {
  const [y, m, d] = v.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

export const arrivalSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'profile.errors.date')
  .refine(isRealDate, 'profile.errors.date')
  .refine((v) => v >= '1950-01-01', 'profile.errors.date')
  .refine((v) => v <= todayIso(), 'profile.errors.dateFuture');

/** How far ahead a planned arrival can be (people planning a move, applying offshore). */
export const PLANNED_ARRIVAL_MAX_YEARS = 5;

function yearsFromToday(years: number): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() + years);
  return todayIso(d);
}

/** A planned arrival: after today, within a few years. */
export const plannedArrivalSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'profile.errors.date')
  .refine(isRealDate, 'profile.errors.date')
  .refine((v) => v > todayIso(), 'profile.errors.datePast')
  .refine((v) => v <= yearsFromToday(PLANNED_ARRIVAL_MAX_YEARS), 'profile.errors.dateTooFar');

/** Edit profile: the day you landed, or the day you plan to. */
export const arrivalOrPlannedSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'profile.errors.date')
  .refine(isRealDate, 'profile.errors.date')
  .refine((v) => v >= '1950-01-01', 'profile.errors.date')
  .refine((v) => v <= yearsFromToday(PLANNED_ARRIVAL_MAX_YEARS), 'profile.errors.dateTooFar');

export const visaStatusSchema = z.enum(['granted', 'applied', 'planning']);
export type VisaStatus = z.infer<typeof visaStatusSchema>;

export const visibilitySchema = z.enum(['public', 'connections', 'private']);

export const visaSchema = z.object({
  subclass: z
    .string()
    .trim()
    .regex(/^(\d{3})?$/, 'profile.errors.subclass'),
  label: z.string().trim().max(60, 'profile.errors.tooLong'),
  status: visaStatusSchema,
  visibility: visibilitySchema,
});

export const profileFormSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, 'profile.errors.nameRequired')
    .max(50, 'profile.errors.tooLong'),
  handle: handleSchema,
  bio: z.string().trim().max(300, 'profile.errors.bioTooLong'),
  origin: z
    .string()
    .regex(/^[A-Z]{2}$/, 'profile.errors.origin')
    .nullable(),
  city: z.string().trim().max(60, 'profile.errors.tooLong'),
  arrivedOn: arrivalOrPlannedSchema.nullable(),
  visa: visaSchema,
});

export type ProfileFormValues = z.infer<typeof profileFormSchema>;
export type Visibility = z.infer<typeof visibilitySchema>;
