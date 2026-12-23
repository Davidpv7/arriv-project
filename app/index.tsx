import { Redirect, type Href } from 'expo-router';
import { useEffect } from 'react';

import { useSession } from '@/features/auth/session';
import { useMyProfile } from '@/features/profile/api';
import { clearPendingLink, pendingLink } from '@/lib/pendingLink';

/**
 * Entry point: sends each person to Welcome, onboarding or Home. Someone who opened a
 * shared link before signing in (a crew, a visa's stats) goes there instead of Home.
 */
export default function Index() {
  const { session } = useSession();
  const profile = useMyProfile();
  const inApp = !!session && !!profile.data?.onboarded_at;
  const shared = inApp ? pendingLink() : null;

  useEffect(() => {
    if (shared) clearPendingLink();
  }, [shared]);

  if (!session) return <Redirect href="/welcome" />;
  if (!profile.data) return null; // root layout keeps the splash up until this loads
  if (!profile.data.onboarded_at) return <Redirect href="/handle" />;
  return <Redirect href={(shared ?? '/home') as Href} />;
}
