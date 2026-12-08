import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View, type ScrollViewInstance } from 'react-native';

import {
  Button,
  Card,
  Chip,
  DepartureBoard,
  DepartureRow,
  Input,
  Screen,
  Text,
} from '@/components/ds';
import { useCommunities, useMyMemberships, type CommunityFilter } from '@/features/communities/api';
import { useNewCrew } from '@/features/communities/newCrewStore';
import { gateCode } from '@/features/feed/format';
import { useMyProfile } from '@/features/profile/api';
import { useTabReselect } from '@/lib/useTabReselect';
import { colors, space } from '@/theme/tokens';

const FILTERS: CommunityFilter[] = ['all', 'near', 'mine', 'joined'];

type Props = {
  /** Opens a crew: push on phones, show beside the board on desktop. */
  onOpen: (slug: string) => void;
  /** Desktop: the crew shown on the right (highlighted on the board). */
  selectedSlug?: string | null;
};

/** Communities as a departures board: search, filter, then open a crew. */
export function Departures({ onOpen, selectedSlug }: Props) {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<CommunityFilter>('all');
  const resetNewCrew = useNewCrew((s) => s.reset);
  const profile = useMyProfile();
  const memberships = useMyMemberships();
  const joinedIds = [...(memberships.data?.keys() ?? [])];
  // "My crews": the ones I own or am an admin of.
  const ownedIds = [...(memberships.data?.entries() ?? [])]
    .filter(([, role]) => role === 'owner' || role === 'moderator')
    .map(([id]) => id);
  const list = useCommunities(search, filter, {
    city: profile.data?.city ?? null,
    ownedIds,
    joinedIds,
  });
  const top = useTabReselect<ScrollViewInstance>(() => {
    void list.refetch();
    void memberships.refetch();
  });

  return (
    <Screen
      scroll
      scrollRef={top.ref}
      onScroll={top.onScroll}
      scrollEventThrottle={top.scrollEventThrottle}
    >
      <View style={styles.stack}>
        <View style={styles.header}>
          <View style={styles.flex}>
            <Text variant="label" color="rust">
              {t('communities.eyebrow')}
            </Text>
            <Text variant="title" accessibilityRole="header">
              {t('communities.title')}
            </Text>
          </View>
          <Button
            label={t('communities.newCrew')}
            variant="dark"
            icon="plus"
            onPress={() => {
              resetNewCrew();
              router.push('/new-crew/name');
            }}
          />
        </View>

        <Input
          label={t('communities.search')}
          value={search}
          onChangeText={setSearch}
          placeholder={t('communities.searchPlaceholder')}
          autoCorrect={false}
          returnKeyType="search"
        />
        <View style={styles.filters} accessibilityRole="radiogroup">
          {FILTERS.map((f) => (
            <Chip
              key={f}
              label={t(`communities.filters.${f}`)}
              selected={filter === f}
              onPress={() => setFilter(f)}
            />
          ))}
        </View>

        {list.isPending ? (
          <ActivityIndicator color={colors.navy} />
        ) : list.isError ? (
          <Text variant="body">{t('common.error')}</Text>
        ) : list.data.length === 0 ? (
          <Card>
            <Text variant="body" color="muted">
              {filter === 'mine' && ownedIds.length === 0
                ? t('communities.emptyMine')
                : t('communities.empty')}
            </Text>
          </Card>
        ) : (
          <DepartureBoard
            accessibilityLabel={t('communities.boardLabel')}
            columns={{ crew: t('board.crew'), gate: t('board.gate'), status: t('board.status') }}
          >
            {list.data.map((c, i) => {
              const joined = memberships.data?.has(c.id) ?? false;
              const status = joined
                ? t('board.joined')
                : c.is_private
                  ? t('board.private')
                  : t('board.boardAction');
              return (
                <DepartureRow
                  key={c.id}
                  name={c.name}
                  gate={gateCode(c.city)}
                  joined={joined}
                  statusLabel={status}
                  isLast={i === list.data.length - 1}
                  onPress={() => onOpen(c.slug)}
                  selected={c.slug === selectedSlug}
                  accessibilityLabel={`${c.name}, ${t('communities.gate', { code: gateCode(c.city) })}, ${t('communities.onBoard', { count: c.member_count })}, ${status}`}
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
  stack: { gap: space[4] },
  header: { flexDirection: 'row', alignItems: 'flex-end', gap: space[3] },
  flex: { flex: 1 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
});
