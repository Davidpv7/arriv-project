import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Card, DepartureBoard, DepartureRow, Header, Screen, Text } from '@/components/ds';
import { useUserId } from '@/features/auth/session';
import { useJoinedCommunities, useMyMemberships } from '@/features/communities/api';
import { gateCode } from '@/features/feed/format';
import { useProfileByHandle } from '@/features/profile/api';
import { colors, space } from '@/theme/tokens';

/**
 * Your crews, on the departures board. Opened from your profile. Which crews someone else
 * has joined is private: their link goes back to their profile.
 */
export default function ProfileCrewsScreen() {
  const { t } = useTranslation();
  const me = useUserId();
  const { handle = '' } = useLocalSearchParams<{ handle: string }>();
  const profile = useProfileByHandle(handle);
  const crews = useJoinedCommunities();
  const memberships = useMyMemberships();
  const goBack = () => (router.canGoBack() ? router.back() : router.replace(`/profile/${handle}`));

  const isMe = !!profile.data && profile.data.id === me;
  const items = isMe ? (crews.data ?? []) : [];

  if (profile.data && !isMe) return <Redirect href={`/profile/${handle}`} />;

  return (
    <Screen scroll>
      <View style={styles.stack}>
        <Header
          onBack={goBack}
          backLabel={t('common.back')}
          eyebrow={t('profile.crewsPage.eyebrow')}
          title={profile.data ? t('profile.crewsPage.mine') : t('common.notFound')}
        />
        {profile.isPending || (isMe && crews.isPending) ? (
          <ActivityIndicator color={colors.navy} />
        ) : items.length === 0 ? (
          <Card>
            <Text variant="body" color="muted">
              {t('profile.crewsPage.empty')}
            </Text>
          </Card>
        ) : (
          <DepartureBoard
            accessibilityLabel={t('communities.boardLabel')}
            columns={{ crew: t('board.crew'), gate: t('board.gate'), status: t('board.status') }}
          >
            {items.map((c, i) => {
              const joined = memberships.data?.has(c.id) ?? false;
              const status = joined ? t('board.joined') : t('board.boardAction');
              return (
                <DepartureRow
                  key={c.id}
                  name={c.name}
                  gate={gateCode(c.city)}
                  joined={joined}
                  statusLabel={status}
                  isLast={i === items.length - 1}
                  onPress={() => router.push(`/community/${c.slug}`)}
                  accessibilityLabel={`${c.name}, ${t('communities.gate', { code: gateCode(c.city) })}, ${status}`}
                />
              );
            })}
          </DepartureBoard>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space[5] },
});
