import type { IconName } from '@/components/ds';
import type { FillColor } from '@/theme/tokens';
import type { Enums } from '@/types/database';

export type ProfileBadge = Enums<'profile_badge'>;

/** How each badge looks on the passport, in the order they're shown. */
const LOOKS: { badge: ProfileBadge; icon: IconName; fill: FillColor }[] = [
  { badge: 'founder', icon: 'plane', fill: 'tangerine' },
  { badge: 'founding_member', icon: 'heart', fill: 'sunshine' },
];

/**
 * Badges for the passport cover. Unknown ones are skipped, so an older app version
 * ignores badges added later.
 */
export const passportBadges = (badges: readonly ProfileBadge[] | undefined) =>
  LOOKS.filter((look) => badges?.includes(look.badge));

/**
 * The badge shown beside a name on posts and comments. Only the founder: while everyone is
 * a founding member, that tag on every name would mean nothing.
 */
export const nameBadge = (badges: readonly ProfileBadge[] | undefined): ProfileBadge | null =>
  badges?.includes('founder') ? 'founder' : null;
