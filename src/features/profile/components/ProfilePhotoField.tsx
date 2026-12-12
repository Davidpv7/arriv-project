import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Avatar, Button, Text } from '@/components/ds';
import { useSetProfilePhoto, type ProfileWithVisa } from '@/features/profile/api';
import { initials } from '@/features/profile/format';
import { pickProfilePhoto } from '@/features/profile/photo';
import { avatarUrl } from '@/lib/storage';
import { space } from '@/theme/tokens';

/** Edit profile: your photo, with Add/Change and Remove. Saves straight away. */
export function ProfilePhotoField({ profile }: { profile: ProfileWithVisa }) {
  const { t } = useTranslation();
  const setPhoto = useSetProfilePhoto();
  const hasPhoto = !!profile.avatar_path;

  const change = async () => {
    const photo = await pickProfilePhoto();
    if (photo) setPhoto.mutate({ photo, previous: profile.avatar_path });
  };

  return (
    <View style={styles.row}>
      <Avatar
        initials={initials(profile.display_name)}
        uri={avatarUrl(profile.avatar_path)}
        size={88}
        fill="sky"
        accessibilityLabel={hasPhoto ? t('profile.photo.yours') : t('profile.photo.none')}
      />
      <View style={styles.actions}>
        <Button
          label={hasPhoto ? t('profile.photo.change') : t('profile.photo.add')}
          variant="secondary"
          icon="image"
          loading={setPhoto.isPending}
          onPress={() => void change()}
        />
        {hasPhoto && !setPhoto.isPending && (
          <Button
            label={t('profile.photo.remove')}
            variant="secondary"
            onPress={() => setPhoto.mutate({ photo: null, previous: profile.avatar_path })}
          />
        )}
        {setPhoto.isError && (
          <Text variant="meta" color="rust" accessibilityLiveRegion="polite">
            {t('profile.photo.failed')}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space[4] },
  actions: { flex: 1, gap: space[2], alignItems: 'flex-start' },
});
