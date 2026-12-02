import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Button, Card, Divider, Header, Screen, Text } from '@/components/ds';
import { useUserId } from '@/features/auth/session';
import {
  useCommunity,
  useCrewMembers,
  useJoinCommunity,
  useMyMemberships,
} from '@/features/communities/api';
import { PersonRow } from '@/features/profile/components/PersonRow';
import { colors, space } from '@/theme/tokens';

/**
 * Who's on board a crew, for its members: owner and moderators first, then everyone by
 * when they joined, each with Connect. Phone and desktop: a centred column.
 */
export default function CrewMembers() {
  const { t } = useTranslation();
  const { slug = '' } = useLocalSearchParams<{ slug: string }>();
  const community = useCommunity(slug);
  const me = useUserId();
  const memberships = useMyMemberships();
  const join = useJoinCommunity();
  const crew = community.data;
  const isMember = !!crew && memberships.data?.has(crew.id);
  const members = useCrewMembers(isMember ? crew?.id : undefined);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace(`/community/${slug}`));

  const loading = community.isPending || memberships.isPending || (isMember && members.isPending);

  return (
    <Screen scroll>
      <View style={styles.stack}>
        <Header
          onBack={goBack}
          backLabel={t('common.back')}
          eyebrow={t('communities.members.eyebrow')}
          title={crew?.name ?? t('communities.members.title')}
        />
        {loading ? (
          <ActivityIndicator color={colors.navy} />
        ) : !crew ? (
          <Text variant="body">{t('communities.notFound')}</Text>
        ) : !isMember ? (
          <Card>
            <Text variant="body">{t('communities.members.joinFirst')}</Text>
            <Button
              label={t('communities.join')}
              loading={join.isPending}
              onPress={() => join.mutate(crew.id)}
            />
          </Card>
        ) : members.isError ? (
          <Text variant="body">{t('common.error')}</Text>
        ) : (
          <>
            <Text variant="meta" color="muted">
              {t('communities.members.hint', { count: members.data?.length ?? 0 })}
            </Text>
            <Card flush>
              {(members.data ?? []).map((m, i) => (
                <View key={m.user_id}>
                  {i > 0 && <Divider />}
                  <PersonRow
                    person={m.profile}
                    badge={
                      [
                        m.role === 'member' ? null : t(`communities.members.roles.${m.role}`),
                        m.user_id === me ? t('communities.members.you') : null,
                      ]
                        .filter(Boolean)
                        .join(' · ') || undefined
                    }
                  />
                </View>
              ))}
            </Card>
          </>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space[4] },
});
