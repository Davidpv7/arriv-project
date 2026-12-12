import type { Database } from '@/types/database';

export type CommunityKind = Database['public']['Enums']['community_kind'];
export type CommunityCount = Database['public']['Functions']['community_counts']['Returns'][number];

/** What a browse page shows: one type of crew, the person's own city, or their crews. */
export type BrowseKind = CommunityKind | 'near' | 'joined';

export const COMMUNITY_KINDS: CommunityKind[] = ['visa', 'city', 'language', 'culture', 'interest'];
const BROWSE_KINDS: BrowseKind[] = [...COMMUNITY_KINDS, 'near', 'joined'];

/** The colour that marks each type on the Communities tab. */
export const KIND_LOOK: Record<CommunityKind | 'near', 'sky' | 'tangerine' | 'sunshine'> = {
  visa: 'sky',
  city: 'tangerine',
  language: 'sunshine',
  culture: 'sky',
  interest: 'sunshine',
  near: 'tangerine',
};

export type BrowseSort = 'members' | 'newest' | 'az';
export const BROWSE_SORTS: BrowseSort[] = ['members', 'newest', 'az'];

/** How many crews the list shows at first, and adds with "Show more". */
export const PAGE_SIZE = 15;
/** The most popular crews shown above the list. */
export const TOP_COUNT = 3;

export function isBrowseKind(value: unknown): value is BrowseKind {
  return typeof value === 'string' && (BROWSE_KINDS as string[]).includes(value);
}

/** Crews per type. */
export function kindTotals(counts: CommunityCount[]): Record<CommunityKind, number> {
  const totals = { visa: 0, city: 0, language: 0, culture: 0, interest: 0 };
  for (const row of counts) totals[row.kind] += row.crews;
  return totals;
}

const samePlace = (a: string | null | undefined, b: string | null | undefined) =>
  !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();

/** Crews of any type based in one place (the "Near me" tile). */
export function crewsIn(counts: CommunityCount[], place: string | null | undefined): number {
  return counts.reduce((sum, row) => (samePlace(row.city, place) ? sum + row.crews : sum), 0);
}

/** Places that have City crews, most crews first, leaving out `except` (your own city). */
export function cityPlaces(
  counts: CommunityCount[],
  except?: string | null,
): { city: string; crews: number }[] {
  return counts
    .filter((row) => row.kind === 'city' && row.city && !samePlace(row.city, except))
    .map((row) => ({ city: row.city.trim(), crews: row.crews }))
    .sort((a, b) => b.crews - a.crews || a.city.localeCompare(b.city));
}

/** The list under the top crews leaves those out, so nobody appears twice. */
export function withoutIds<T extends { id: string }>(list: T[], ids: string[]): T[] {
  const skip = new Set(ids);
  return list.filter((item) => !skip.has(item.id));
}

/** Below this many people talking, trending crews just say "Active", so small numbers never make a crew look empty. */
export const TALKING_SHOWN_FROM = 5;

/** Whether to show how many people are talking, or just "Active". */
export function showsTalkingCount(people: number): boolean {
  return people >= TALKING_SHOWN_FROM;
}
