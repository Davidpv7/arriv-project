/** Pure visa stats helpers: read what get_visa_stats() returns. No native modules. */

import { z } from 'zod';

import { daysUntil, formatDay, type Milestone } from '@/features/journey/rules';
import { todayIso } from '@/features/profile/places';
import type { Json } from '@/types/database';

const count = z.number().int().nonnegative();
const nullableCount = count.nullable();

// The database leaves out (or nulls) anything built from fewer than 5 people:
// single figures under 5, and months lodged with fewer than 5 members.
// The chart keys came later (22 Dec 2026), so they default if a database lacks them.
const visaStatsSchema = z.object({
  subclass: z.string(),
  min_group: z.number().int(),
  waiting: nullableCount,
  granted_7d: nullableCount,
  granted_30d: nullableCount,
  wait_days: z
    .object({
      people: z.number().int(),
      p25: z.number(),
      median: z.number(),
      p75: z.number(),
    })
    .nullable(),
  weekly_grants: z.array(count).nullable(),
  waiting_by_month: z.array(z.object({ month: z.string(), people: z.number().int() })),
  by_month: z
    .array(z.object({ month: z.string(), waiting: count, granted: count }))
    .optional()
    .default([]),
  wait_months: z.array(count).nullable().optional().default(null),
  median_by_month: z
    .array(z.object({ month: z.string(), median_days: z.number().nullable() }))
    .nullable()
    .optional()
    .default(null),
});

export type VisaStats = z.infer<typeof visaStatsSchema>;
export type MonthLodged = VisaStats['by_month'][number];

/** The RPC's JSON as typed stats, or null for an invalid subclass or an unexpected shape. */
export function parseVisaStats(json: Json | null): VisaStats | null {
  const parsed = visaStatsSchema.safeParse(json);
  return parsed.success ? parsed.data : null;
}

/** True when nothing can be shown yet (every figure is under the minimum group). */
export function isEmptyStats(s: VisaStats): boolean {
  return (
    s.waiting == null &&
    s.granted_7d == null &&
    s.granted_30d == null &&
    s.wait_days == null &&
    s.weekly_grants == null &&
    s.by_month.length === 0 &&
    s.wait_months == null &&
    s.median_by_month == null
  );
}

const subclassListSchema = z.array(z.object({ subclass: z.string(), people: count }));
export type SharedSubclass = z.infer<typeof subclassListSchema>[number];

/** The subclasses 5 or more members share, most shared first. */
export function parseSubclassList(json: Json | null): SharedSubclass[] {
  const parsed = subclassListSchema.safeParse(json);
  return parsed.success ? parsed.data : [];
}

/** "2026-03" -> "Mar 2026". */
export const formatMonth = (month: string) => formatDay(`${month}-01`).replace(/^\d+ /, '');

/** "2026-03" -> "Mar 26", for chart labels. */
export const formatMonthShort = (month: string) =>
  formatMonth(month).replace(/ \d\d(\d\d)$/, ' $1');

/** Days as months, to one decimal: 137 -> 4.5. */
export const toMonths = (days: number) => Math.round((days / 30.44) * 10) / 10;

/** A 3-digit subclass, or null. */
export const cleanSubclass = (v: string | null | undefined) => {
  const s = (v ?? '').trim();
  return /^\d{3}$/.test(s) ? s : null;
};

export type MyWait = {
  /** "2026-08". */
  lodgedMonth: string;
  /** Days from lodging to today (still waiting) or to the grant. */
  days: number;
  granted: boolean;
  /** The stamp these dates come from. */
  stampId: string;
};

/**
 * My own counted stamp for this subclass, to place me on the charts. Only shown to me.
 * Prefers a stamp that's still waiting, then the latest grant.
 */
export function myWait(
  milestones: Pick<
    Milestone,
    'id' | 'kind' | 'visa_subclass' | 'share_stats' | 'lodged_on' | 'status' | 'happened_on'
  >[],
  subclass: string,
  today = todayIso(),
): MyWait | null {
  const mine = milestones.filter(
    (m) => m.kind === 'visa' && m.share_stats && m.visa_subclass === subclass && m.lodged_on,
  );
  const waiting = mine.find((m) => m.status === 'upcoming');
  const granted = mine
    .filter((m) => m.status === 'done' && m.happened_on)
    .sort((a, b) => (b.happened_on ?? '').localeCompare(a.happened_on ?? ''))[0];
  const m = waiting ?? granted;
  if (!m?.lodged_on) return null;
  const end = waiting ? today : (m.happened_on ?? today);
  return {
    lodgedMonth: m.lodged_on.slice(0, 7),
    days: Math.max(0, daysUntil(end, m.lodged_on)),
    granted: !waiting,
    stampId: m.id,
  };
}

/** Where Home Affairs publishes official processing times. */
export const OFFICIAL_PROCESSING_TIMES_URL =
  'https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-processing-times/global-visa-processing-times';
