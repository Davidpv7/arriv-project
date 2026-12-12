import { useLocalSearchParams } from 'expo-router';

import { ProfileView } from '@/features/profile/components/ProfileView';

/** Someone's profile, or your own when opened from a post, a crew or the boarding pass. */
export default function ProfileScreen() {
  const { handle = '' } = useLocalSearchParams<{ handle: string }>();
  return <ProfileView handle={handle} />;
}
