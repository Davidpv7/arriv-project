/** Pure helpers for occupations on skilled visa stamps and their stats. No native modules. */

import { z } from 'zod';

import type { Json, Tables } from '@/types/database';

/**
 * Skilled and employer visas, the only ones whose stamps can carry an occupation.
 * The database holds the same list (milestones_occupation_skilled).
 */
export const SKILLED_SUBCLASSES = ['186', '189', '190', '191', '482', '491', '494'] as const;

export const isSkilledSubclass = (subclass: string | null | undefined): boolean =>
  !!subclass && (SKILLED_SUBCLASSES as readonly string[]).includes(subclass.trim());

export type Occupation = Pick<Tables<'occupations'>, 'code' | 'title'>;

const normalise = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

/**
 * Occupations matching what someone typed: a code (or its start), or words in the
 * title in any order. Titles that start with the words come first.
 */
export function searchOccupations(list: Occupation[], query: string, limit = 30): Occupation[] {
  const q = normalise(query.trim());
  if (!q) return [];
  if (/^\d+$/.test(q)) return list.filter((o) => o.code.startsWith(q)).slice(0, limit);
  const words = q.split(/\s+/);
  const hits = list.filter((o) => {
    const title = normalise(o.title);
    return words.every((w) => title.includes(w));
  });
  const starts = (o: Occupation) => (normalise(o.title).startsWith(words[0] ?? '') ? 0 : 1);
  return hits
    .sort((a, b) => starts(a) - starts(b) || a.title.localeCompare(b.title))
    .slice(0, limit);
}

const count = z.number().int().nonnegative();
const waitDays = z.object({ p25: z.number(), median: z.number(), p75: z.number() });

// The database lists only occupations with 5 or more shared stamps, and leaves the
// wait out (null) until 5 of them were granted in the last 12 months.
const occupationStatsSchema = z.object({
  subclass: z.string(),
  min_group: z.number().int(),
  all: waitDays.extend({ granted: count }).nullable(),
  occupations: z.array(
    z.object({
      code: z.string(),
      title: z.string(),
      people: count,
      waiting: count,
      granted: count,
      wait_days: waitDays.nullable(),
    }),
  ),
});

export type OccupationStats = z.infer<typeof occupationStatsSchema>;
export type OccupationRow = OccupationStats['occupations'][number];

/** The RPC's JSON as typed stats, or null for a non-skilled subclass or an unexpected shape. */
export function parseOccupationStats(json: Json | null): OccupationStats | null {
  const parsed = occupationStatsSchema.safeParse(json);
  return parsed.success ? parsed.data : null;
}

/**
 * Where my occupation stands in this visa's stats (only I see this):
 * listed (5 or more count it), notListed (counted, fewer than 5 so far),
 * notCounted (on my stamp but not counted), or none.
 */
export type MyOccupationStatus = 'listed' | 'notListed' | 'notCounted' | 'none';

export function myOccupationStatus(
  stamp: Pick<Tables<'milestones'>, 'occupation_code' | 'share_occupation'> | undefined,
  stats: OccupationStats | null | undefined,
): MyOccupationStatus {
  const code = stamp?.occupation_code;
  if (!code) return 'none';
  if (!stamp.share_occupation) return 'notCounted';
  return stats?.occupations.some((o) => o.code === code) ? 'listed' : 'notListed';
}

export type OccupationSort = 'shared' | 'az';

/** Most shared first (the database's order) or A to Z. Never by speed. */
export function sortOccupations(rows: OccupationRow[], sort: OccupationSort): OccupationRow[] {
  if (sort === 'shared') return rows;
  return [...rows].sort((a, b) => a.title.localeCompare(b.title));
}

/** Home Affairs' skilled occupation lists: the government sets which occupations count. */
export const OFFICIAL_OCCUPATION_LISTS_URL =
  'https://immi.homeaffairs.gov.au/visas/working-in-australia/skill-occupation-list';
