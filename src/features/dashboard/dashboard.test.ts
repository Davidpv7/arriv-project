import { dashboardSchema } from './api';
import { dayLabel } from './format';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/features/safety/api', () => ({ useIsAdmin: () => true }));

it('labels days without shifting them', () => {
  expect(dayLabel('2026-12-10')).toBe('10 Dec');
  expect(dayLabel('2027-01-01')).toBe('1 Jan');
});

it('accepts days with no active figure, and refuses a broken answer', () => {
  const trend = { week: 0, previous: 0 };
  const good = {
    members: { total: 1, today: 0, week: 1, month: 1, onboarded: 1, email: 1, google: 0, apple: 0 },
    signups: [{ day: '2026-12-10', count: 1 }],
    active: { day: 1, week: 1, month: 1 },
    daily_active: [{ day: '2026-12-10', count: null }],
    push: { ios: 0, android: 0 },
    activity: { posts: trend, comments: trend, crews: trend, messages: trend },
    top_crews: [],
    top_countries: [],
    top_cities: [],
    open_reports: 0,
  };
  expect(dashboardSchema.safeParse(good).success).toBe(true);
  expect(dashboardSchema.safeParse({ ...good, members: null }).success).toBe(false);
});
