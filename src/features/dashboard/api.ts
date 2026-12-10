import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import { useIsAdmin } from '@/features/safety/api';
import { supabase } from '@/lib/supabase';

const count = z.number().int().min(0);
const trend = z.object({ week: count, previous: count });
const ranked = z.array(z.object({ label: z.string(), count }));

/** The shape get_admin_dashboard() returns: totals only. */
export const dashboardSchema = z.object({
  members: z.object({
    total: count,
    today: count,
    week: count,
    month: count,
    onboarded: count,
    email: count,
    google: count,
    apple: count,
  }),
  signups: z.array(z.object({ day: z.string(), count })),
  active: z.object({ day: count, week: count, month: count }),
  /** null: that day wasn't recorded. */
  daily_active: z.array(z.object({ day: z.string(), count: count.nullable() })),
  push: z.object({ ios: count, android: count }),
  activity: z.object({ posts: trend, comments: trend, crews: trend, messages: trend }),
  top_crews: z.array(z.object({ name: z.string(), slug: z.string(), count })),
  top_countries: ranked,
  top_cities: ranked,
  open_reports: count,
});

export type Dashboard = z.infer<typeof dashboardSchema>;

/** Totals for the owner dashboard. The database refuses anyone who isn't an admin. */
export function useDashboard() {
  const isAdmin = useIsAdmin();
  return useQuery({
    queryKey: ['admin', 'dashboard'],
    enabled: isAdmin,
    queryFn: async (): Promise<Dashboard> => {
      const { data, error } = await supabase.rpc('get_admin_dashboard');
      if (error) throw error;
      return dashboardSchema.parse(data);
    },
  });
}
