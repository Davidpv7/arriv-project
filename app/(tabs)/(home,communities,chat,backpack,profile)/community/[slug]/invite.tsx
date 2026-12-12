import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Button, Header, Screen, Text } from '@/components/ds';
import {
  useCommunity,
  useCommunityInvites,
  useCrewMembers,
  useInviteToCommunity,
  useMyMemberships,
  type Community,
} from '@/features/communities/api';
import { PeoplePicker } from '@/features/chat/components/PeoplePicker';
import type { ConnectionPerson } from '@/features/profile/api';
import { colors, space } from '@/theme/tokens';

const goBack = (slug: string) =>
  router.canGoBack() ? router.back() : router.replace(`/community/${slug}`);

/**
 * Invite connections to a crew (any member). People already on board or invited are
 * left out. Phone and desktop: a centred column.
 */
export default function InviteToCrew() {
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
  if (!crew || !memberships.data?.has(crew.id)) {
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
  return <InviteForm crew={crew} />;
}

function InviteForm({ crew }: { crew: Community }) {
  const { t } = useTranslation();
  const members = useCrewMembers(crew.id);
  const invites = useCommunityInvites(crew.id);
  const invite = useInviteToCommunity(crew.id);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [result, setResult] = useState<number | null>(null);

  const exclude = useMemo(
    () => new Set([...(members.data?.map((m) => m.user_id) ?? []), ...(invites.data ?? [])]),
    [members.data, invites.data],
  );

  const toggle = (p: ConnectionPerson) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(p.id)) next.delete(p.id);
      else next.add(p.id);
      return next;
    });

  return (
    <Screen scroll>
      <View style={styles.stack}>
        <Header
          onBack={() => goBack(crew.slug)}
          backLabel={t('common.back')}
          eyebrow={crew.name}
          title={t('communities.invite.title')}
        />
        <Text variant="meta" color="muted">
          {t('communities.invite.hint')}
        </Text>
        {members.isPending || invites.isPending ? (
          <ActivityIndicator color={colors.navy} />
        ) : (
          <PeoplePicker mode="multi" selected={picked} onPick={toggle} exclude={exclude} />
        )}
        {result !== null && (
          <Text
            variant="meta"
            color={result > 0 ? 'teal' : 'muted'}
            accessibilityLiveRegion="polite"
          >
            {result > 0
              ? t('communities.invite.sent', { count: result })
              : t('communities.invite.none')}
          </Text>
        )}
        {invite.isError && (
          <Text variant="meta" color="rust">
            {t('common.error')}
          </Text>
        )}
        <Button
          label={
            picked.size > 0
              ? `${t('communities.invite.send')} · ${t('communities.invite.selected', { count: picked.size })}`
              : t('communities.invite.send')
          }
          fullWidth
          disabled={picked.size === 0}
          loading={invite.isPending}
          onPress={() =>
            invite.mutate([...picked], {
              onSuccess: (count) => {
                setResult(count);
                setPicked(new Set());
                if (count > 0) goBack(crew.slug);
              },
            })
          }
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space[4] },
});
