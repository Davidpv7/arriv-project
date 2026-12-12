import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Button, Card, Divider, Header, ListRow, Screen, Text } from '@/components/ds';
import {
  isCrewAdmin,
  useCommunity,
  useJoinRequests,
  useMyMemberships,
  useRespondToJoinRequest,
  type Community,
} from '@/features/communities/api';
import { initials } from '@/features/profile/format';
import { avatarUrl } from '@/lib/storage';
import { colors, space } from '@/theme/tokens';

const goBack = (slug: string) =>
  router.canGoBack() ? router.back() : router.replace(`/community/${slug}`);

/**
 * People asking to join a private crew, oldest first, for its owner and admins: approve
 * (they join) or decline. Phone and desktop: a centred column.
 */
export default function JoinRequests() {
  const { t } = useTranslation();
  const { slug = '' } = useLocalSearchParams<{ slug: string }>();
  const community = useCommunity(slug);
  const memberships = useMyMemberships();

  if (community.isPending || memberships.isPending) {
    return (
      <Screen>
        <ActivityIndicator color={colors.navy} />
      </Screen>
    );
  }
  const crew = community.data;
  if (!crew || !isCrewAdmin(memberships.data?.get(crew.id))) {
    return (
      <Screen scroll>
        <Header
          onBack={() => goBack(slug)}
          backLabel={t('common.back')}
          title={t('communities.notFound')}
        />
      </Screen>
    );
  }
  return <RequestList crew={crew} />;
}

function RequestList({ crew }: { crew: Community }) {
  const { t } = useTranslation();
  const requests = useJoinRequests(crew.id);
  const respond = useRespondToJoinRequest();
  const answering = respond.isPending ? respond.variables?.userId : undefined;

  return (
    <Screen scroll>
      <View style={styles.stack}>
        <Header
          onBack={() => goBack(crew.slug)}
          backLabel={t('common.back')}
          eyebrow={crew.name}
          title={t('communities.requests.title')}
        />
        {!crew.is_private && (
          <Text variant="meta" color="muted">
            {t('communities.requests.publicNote')}
          </Text>
        )}
        {respond.isError && (
          <Text variant="meta" color="rust" accessibilityLiveRegion="polite">
            {t('common.error')}
          </Text>
        )}
        {requests.isPending ? (
          <ActivityIndicator color={colors.navy} />
        ) : requests.isError ? (
          <Text variant="body">{t('common.error')}</Text>
        ) : requests.data.length === 0 ? (
          <Card>
            <Text variant="body" color="muted">
              {t('communities.requests.empty')}
            </Text>
          </Card>
        ) : (
          <Card flush>
            {requests.data.map((r, i) => (
              <View key={r.user_id}>
                {i > 0 && <Divider />}
                <ListRow
                  title={r.profile.display_name}
                  meta={[`@${r.profile.handle}`, r.profile.city].filter(Boolean).join(' · ')}
                  avatar={{
                    initials: initials(r.profile.display_name),
                    uri: avatarUrl(r.profile.avatar_path),
                  }}
                  right={<></>}
                  onPress={() => router.push(`/profile/${r.profile.handle}`)}
                />
                <View style={styles.answers}>
                  <View style={styles.flex}>
                    <Button
                      label={t('communities.requests.decline')}
                      variant="secondary"
                      fullWidth
                      disabled={respond.isPending}
                      accessibilityLabel={t('communities.requests.declineA11y', {
                        name: r.profile.display_name,
                      })}
                      onPress={() =>
                        respond.mutate({ communityId: crew.id, userId: r.user_id, accept: false })
                      }
                    />
                  </View>
                  <View style={styles.flex}>
                    <Button
                      label={t('communities.requests.approve')}
                      fullWidth
                      loading={answering === r.user_id}
                      disabled={respond.isPending}
                      accessibilityLabel={t('communities.requests.approveA11y', {
                        name: r.profile.display_name,
                      })}
                      onPress={() =>
                        respond.mutate({ communityId: crew.id, userId: r.user_id, accept: true })
                      }
                    />
                  </View>
                </View>
              </View>
            ))}
          </Card>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space[4] },
  answers: {
    flexDirection: 'row',
    gap: space[3],
    paddingHorizontal: space[4],
    paddingBottom: space[4],
  },
  flex: { flex: 1 },
});
