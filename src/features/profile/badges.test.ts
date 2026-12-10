import { nameBadge, passportBadges, type ProfileBadge } from './badges';

const names = (b: ProfileBadge[] | undefined) => passportBadges(b).map((x) => x.badge);

it('shows badges on the passport in a fixed order, founder first', () => {
  expect(names(['founding_member', 'founder'])).toEqual(['founder', 'founding_member']);
  expect(names(['founding_member'])).toEqual(['founding_member']);
  expect(names([])).toEqual([]);
  expect(names(undefined)).toEqual([]);
});

it('skips badges this app version does not know', () => {
  expect(names(['verified' as ProfileBadge, 'founding_member'])).toEqual(['founding_member']);
});

it('puts only the founder badge beside a name', () => {
  expect(nameBadge(['founder', 'founding_member'])).toBe('founder');
  expect(nameBadge(['founding_member'])).toBeNull();
});
