import { ActivityIndicator } from 'react-native';

import { Screen } from '@/components/ds';
import { ProfileView } from '@/features/profile/components/ProfileView';
import { useMyProfile } from '@/features/profile/api';
import { colors } from '@/theme/tokens';

/** Profile tab: your own profile, with shortcuts to your Backpack, Journey and Settings. */
export default function ProfileTab() {
  const me = useMyProfile();
  if (!me.data) {
    return (
      <Screen>
        <ActivityIndicator color={colors.navy} />
      </Screen>
    );
  }
  return <ProfileView handle={me.data.handle} asTab />;
}
