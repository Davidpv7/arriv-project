import { daysUntil, stampInk, type Milestone, type MilestoneKind } from './rules';

/**
 * Share cards: images people post outside Arriv (Instagram, WhatsApp). They show only
 * stamps and what the owner turns on: never notes, documents, reminders or exact dates.
 */

/** Big stamps with titles up to this many; beyond it they get smaller, 3 across. */
export const BIG_STAMPS_MAX = 6;
/** The most stamps a story card has room for. More than that: the latest, then "+N more". */
export const STORY_STAMPS_MAX = 12;
/** The square card is shorter: at most this many. */
export const SQUARE_STAMPS_MAX = 6;

export type CardFormat = 'story' | 'square';

/** The pixel size of the saved image. */
export const CARD_PIXELS: Record<CardFormat, { width: number; height: number }> = {
  story: { width: 1080, height: 1920 },
  square: { width: 1080, height: 1080 },
};

export type CardStampInput = Pick<
  Milestone,
  'id' | 'kind' | 'title' | 'visa_subclass' | 'place' | 'happened_on' | 'created_at'
>;

export type CardStamp = {
  id: string;
  kind: MilestoneKind;
  /** The subclass or place code, big in the middle of the ring; null when there's neither. */
  code: string | null;
  title: string;
  ink: 'rust' | 'teal';
};

export type CardStampLayout = {
  stamps: CardStamp[];
  /** Stamps left off the card, for the "+N more" circle (0: no circle). */
  more: number;
  /** Small stamps, 3 across (from 7 stamps on a story card, always on a square one). */
  small: boolean;
  total: number;
};

const byDate = (a: CardStampInput, b: CardStampInput) =>
  (a.happened_on ?? '').localeCompare(b.happened_on ?? '') ||
  a.created_at.localeCompare(b.created_at);

/**
 * Which stamps go on a journey card, oldest first so it reads like a passport. When
 * there are more than fit, it keeps the latest and leaves one place for "+N more".
 */
export function cardStampLayout(done: CardStampInput[], format: CardFormat): CardStampLayout {
  const max = format === 'story' ? STORY_STAMPS_MAX : SQUARE_STAMPS_MAX;
  const sorted = [...done].sort(byDate);
  const fits = sorted.length <= max;
  const shown = fits ? sorted : sorted.slice(sorted.length - (max - 1));
  return {
    stamps: shown.map((m) => ({
      id: m.id,
      kind: m.kind,
      code: (m.visa_subclass ?? m.place)?.toUpperCase() ?? null,
      title: m.title,
      ink: stampInk(m.kind),
    })),
    more: sorted.length - shown.length,
    small: format === 'square' || sorted.length > BIG_STAMPS_MAX,
    total: sorted.length,
  };
}

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

/** "FEB 2026" from "2026-02-03": the card shows months, never the day. */
export function cardMonth(iso: string): string {
  const [y, m] = iso.split('-').map(Number);
  return `${MONTHS[(m ?? 1) - 1]} ${y}`;
}

export type GrantedCardFacts = {
  subclass: string;
  granted: string;
  /** Lodged month and the wait in days, when the stamp has a lodged date. */
  lodged: string | null;
  days: number | null;
};

/** Visa and PR stamps with a subclass, once granted, get the "granted" card. */
export const hasGrantedCard = (
  m: Pick<Milestone, 'kind' | 'status' | 'visa_subclass' | 'happened_on'>,
) =>
  (m.kind === 'visa' || m.kind === 'pr') &&
  m.status === 'done' &&
  !!m.visa_subclass &&
  !!m.happened_on;

/** What the granted card says, from the member's own stamp; null when it has no card. */
export function grantedCardFacts(
  m: Pick<Milestone, 'kind' | 'status' | 'visa_subclass' | 'happened_on' | 'lodged_on'>,
): GrantedCardFacts | null {
  if (!hasGrantedCard(m)) return null;
  const granted = m.happened_on!;
  const lodged = m.lodged_on && m.lodged_on <= granted ? m.lodged_on : null;
  return {
    subclass: m.visa_subclass!,
    granted: cardMonth(granted),
    lodged: lodged ? cardMonth(lodged) : null,
    days: lodged ? daysUntil(granted, lodged) : null,
  };
}

/** "Ana" from "Ana Costa". */
export const firstName = (displayName: string) => displayName.trim().split(/\s+/)[0] ?? '';
