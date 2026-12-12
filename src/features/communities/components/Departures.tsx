import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
  type ScrollViewInstance,
} from 'react-native';

import { Button, Card, Input, Screen, Text } from '@/components/ds';
import {
  useBrowseCommunities,
  useCommunities,
  useCommunityCounts,
  useJoinedCommunities,
  useMyMemberships,
  useTrendingCommunities,
} from '@/features/communities/api';
import {
  COMMUNITY_KINDS,
  KIND_LOOK,
  crewsIn,
  kindTotals,
  showsTalkingCount,
  type BrowseKind,
  type CommunityKind,
} from '@/features/communities/browse';
import { useNewCrew } from '@/features/communities/newCrewStore';
import { useMyProfile } from '@/features/profile/api';
import { useTabReselect } from '@/lib/useTabReselect';
import { colors, space, touchTarget } from '@/theme/tokens';

import { CrewBoard, KindChip, YourCrewsButton } from './CrewCards';

/** Rows on the main board. */
const BOARD_ROWS = 7;

type Props = {
  /** Opens a crew: push on phones, show beside the board on desktop. */
  onOpen: (slug: string) => void;
  /** Opens a browse page (one type, near me, or your crews). */
  onBrowse: (kind: BrowseKind) => void;
  /** Desktop: the crew shown on the right (highlighted). */
  selectedSlug?: string | null;
};

/**
 * Communities tab, kept calm (12 Dec 2026): search, one button for your crews, the board of
 * crews trending this week (most popular when nothing is trending), then the types as small
 * rectangles.
 */
export function Departures({ onOpen, onBrowse, selectedSlug }: Props) {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const resetNewCrew = useNewCrew((s) => s.reset);
  const profile = useMyProfile();
  const memberships = useMyMemberships();
  const joined = useJoinedCommunities();
  const counts = useCommunityCounts();
  const trending = useTrendingCommunities({}, BOARD_ROWS);
  const nothingTrending = trending.isSuccess && trending.data.length === 0;
  const popular = useBrowseCommunities({
    sort: 'members',
    limit: BOARD_ROWS,
    enabled: nothingTrending,
  });
  const searching = search.trim().length > 0;
  const results = useCommunities(
    search,
    'all',
    { city: null, ownedIds: [], joinedIds: [] },
    searching,
  );
  const top = useTabReselect<ScrollViewInstance>(() => {
    void memberships.refetch();
    void joined.refetch();
    void counts.refetch();
    void trending.refetch();
  });

  const joinedIds = new Set(memberships.data?.keys() ?? []);
  const managing = [...(memberships.data?.values() ?? [])].filter(
    (role) => role === 'owner' || role === 'moderator',
  ).length;
  const joinedCount = joinedIds.size;
  const yoursMeta =
    joinedCount === 0
      ? t('communities.yourCrewsNone')
      : managing > 0
        ? t('communities.yourCrewsMeta', { count: joinedCount, managing })
        : t('communities.yourCrewsJoined', { count: joinedCount });

  const city = profile.data?.city ?? null;
  const totals = counts.data ? kindTotals(counts.data) : null;
  const kinds: { key: CommunityKind | 'near'; title: string; count: number | null }[] = [
    ...COMMUNITY_KINDS.map((kind) => ({
      key: kind,
      title: t(`communities.kinds.${kind}`),
      count: totals ? totals[kind] : null,
    })),
    ...(city
      ? [
          {
            key: 'near' as const,
            title: t('communities.nearMe'),
            count: counts.data ? crewsIn(counts.data, city) : null,
          },
        ]
      : []),
  ];
  const kindRows = Array.from({ length: Math.ceil(kinds.length / 2) }, (_, i) =>
    kinds.slice(i * 2, i * 2 + 2),
  );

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

        {searching ? (
          <Section title={t('communities.searchResults')}>
            {results.isPending ? (
              <ActivityIndicator color={colors.navy} />
            ) : results.isError ? (
              <Text variant="body">{t('common.error')}</Text>
            ) : results.data.length === 0 ? (
              <Card>
                <Text variant="body" color="muted">
                  {t('communities.empty')}
                </Text>
              </Card>
            ) : (
              <CrewBoard
                crews={results.data}
                joinedIds={joinedIds}
                onOpen={onOpen}
                selectedSlug={selectedSlug}
              />
            )}
          </Section>
        ) : (
          <>
            <YourCrewsButton
              stamps={joined.data ?? []}
              title={t('communities.yourCrews')}
              meta={yoursMeta}
              onPress={() => onBrowse('joined')}
            />

            {nothingTrending ? (
              (popular.data?.length ?? 0) > 0 && (
                <Section title={t('communities.popularTitle')}>
                  <CrewBoard
                    crews={popular.data ?? []}
                    joinedIds={joinedIds}
                    onOpen={onOpen}
                    selectedSlug={selectedSlug}
                  />
                </Section>
              )
            ) : (
              <Section title={t('communities.trendingTitle')}>
                {trending.isPending ? (
                  <ActivityIndicator color={colors.navy} />
                ) : trending.isError ? (
                  <Text variant="body">{t('common.error')}</Text>
                ) : (
                  <CrewBoard
                    crews={trending.data}
                    joinedIds={joinedIds}
                    onOpen={onOpen}
                    selectedSlug={selectedSlug}
                    statusColumn={t('communities.talkingColumn')}
                    status={(c) => {
                      const n = trending.data.find((x) => x.id === c.id)?.activePeople ?? 0;
                      return joinedIds.has(c.id)
                        ? { label: t('board.joined'), spoken: t('board.joined') }
                        : showsTalkingCount(n)
                          ? {
                              label: String(n),
                              spoken: t('communities.talkingSpoken', { count: n }),
                            }
                          : {
                              label: t('communities.active'),
                              spoken: t('communities.activeSpoken'),
                            };
                    }}
                  />
                )}
              </Section>
            )}

            <Section title={t('communities.browseTitle')}>
              {counts.isError ? (
                <Text variant="body">{t('common.error')}</Text>
              ) : (
                kindRows.map((row) => (
                  <View key={row.map((k) => k.key).join()} style={styles.kindRow}>
                    {row.map((k) => (
                      <KindChip
                        key={k.key}
                        fill={KIND_LOOK[k.key]}
                        title={k.title}
                        count={k.count}
                        spokenCount={t('communities.crewCount', { count: k.count ?? 0 })}
                        onPress={() => onBrowse(k.key)}
                      />
                    ))}
                    {row.length === 1 && <View style={styles.flex} />}
                  </View>
                ))
              )}
            </Section>
          </>
        )}
      </View>
    </Screen>
  );
}

/** A titled block with an optional link on the right ("See all"). */
export function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: { label: string; onPress: () => void; accessibilityLabel?: string };
  children: ReactNode;
}) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <Text variant="heading" accessibilityRole="header" style={styles.flex}>
          {title}
        </Text>
        {action && (
          <Pressable
            onPress={action.onPress}
            accessibilityRole="link"
            accessibilityLabel={action.accessibilityLabel ?? action.label}
            style={({ pressed }) => [styles.action, pressed && styles.pressed]}
          >
            <Text variant="meta" color="rust">
              {action.label}
            </Text>
          </Pressable>
        )}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space[5] },
  header: { flexDirection: 'row', alignItems: 'flex-end', gap: space[3] },
  flex: { flex: 1 },
  section: { gap: space[3] },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  action: { minHeight: touchTarget, justifyContent: 'center', paddingLeft: space[2] },
  pressed: { opacity: 0.7 },
  kindRow: { flexDirection: 'row', gap: space[2] },
});
