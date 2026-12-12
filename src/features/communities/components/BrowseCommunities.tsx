import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import { Button, Card, Chip, Divider, Header, Input, ListRow, Screen, Text } from '@/components/ds';
import {
  useBrowseCommunities,
  useCommunities,
  useCommunityCounts,
  useMyMemberships,
  useTrendingCommunities,
  type Community,
} from '@/features/communities/api';
import {
  BROWSE_SORTS,
  PAGE_SIZE,
  TOP_COUNT,
  cityPlaces,
  withoutIds,
  type BrowseKind,
  type BrowseSort,
  type CommunityKind,
} from '@/features/communities/browse';
import { gateCode } from '@/features/feed/format';
import { useMyProfile } from '@/features/profile/api';
import { colors, space } from '@/theme/tokens';

import { CrewBoard, CrewCard, TrendingCard } from './CrewCards';
import { Section } from './Departures';

type Props = {
  kind: BrowseKind;
  /** City crews in one place (City → a city). */
  place?: string | null;
  onOpen: (slug: string) => void;
  onBrowse: (kind: BrowseKind, place?: string) => void;
  onBack: () => void;
  /** Desktop: the crew shown on the right (highlighted). */
  selectedSlug?: string | null;
};

/** One browse page: a type of crew, a city, near me, or your crews. */
export function BrowseCommunities({ kind, place, onOpen, onBrowse, onBack, selectedSlug }: Props) {
  const { t } = useTranslation();
  const myCity = useMyProfile().data?.city ?? null;
  const memberships = useMyMemberships();
  const joinedIds = new Set(memberships.data?.keys() ?? []);

  const title = place ?? t(`communities.browse.titles.${kind}`);
  const intro = place
    ? t('communities.browse.placeIntro', { city: place })
    : t(`communities.browse.intro.${kind}`, { city: myCity ?? '' });
  const eyebrow =
    kind === 'joined'
      ? t('communities.eyebrow')
      : t('communities.browse.eyebrow', {
          kind: kind === 'near' ? title : t(`communities.kinds.${kind}`),
        });

  const shared = { joinedIds, onOpen, selectedSlug };
  let body;
  if (kind === 'joined') body = <JoinedCrews {...shared} />;
  else if (kind === 'near' && !myCity) {
    body = (
      <Card>
        <Text variant="body" color="muted">
          {t('communities.browse.noCity')}
        </Text>
      </Card>
    );
  } else if (kind === 'city' && !place) {
    body = <CityPlaces {...shared} myCity={myCity} onBrowse={onBrowse} />;
  } else {
    body = (
      <CrewList
        {...shared}
        scope={kind === 'near' ? { city: myCity } : { kind, city: place ?? null }}
      />
    );
  }

  return (
    <Screen scroll>
      <View style={styles.stack}>
        <View style={styles.intro}>
          <Header onBack={onBack} backLabel={t('common.back')} eyebrow={eyebrow} title={title} />
          <Text variant="body" color="muted">
            {intro}
          </Text>
        </View>
        {body}
      </View>
    </Screen>
  );
}

type Shared = {
  joinedIds: ReadonlySet<string>;
  onOpen: (slug: string) => void;
  selectedSlug?: string | null;
};

/** Top 3, trending this week, then every other crew with sort and "Show more". */
function CrewList({
  scope,
  joinedIds,
  onOpen,
  selectedSlug,
}: Shared & { scope: { kind?: CommunityKind; city: string | null } }) {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<BrowseSort>('members');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const searching = search.trim().length > 0;

  const top = useBrowseCommunities({ ...scope, sort: 'members', limit: TOP_COUNT + 1 });
  // A top 3 only makes sense when there are more crews to list below it.
  const showTop = !searching && (top.data?.length ?? 0) > TOP_COUNT;
  const topCrews = showTop ? (top.data ?? []).slice(0, TOP_COUNT) : [];
  const trending = useTrendingCommunities(scope, 6);
  const fetchCount = limit + topCrews.length;
  const list = useBrowseCommunities({ ...scope, search, sort, limit: fetchCount });
  const rest = withoutIds(
    list.data ?? [],
    topCrews.map((c) => c.id),
  );
  const hasMore = (list.data?.length ?? 0) >= fetchCount;

  return (
    <>
      <Input
        label={t('communities.browse.search')}
        value={search}
        onChangeText={(text) => {
          setSearch(text);
          setLimit(PAGE_SIZE);
        }}
        autoCorrect={false}
        returnKeyType="search"
      />

      {showTop && (
        <Section title={t('communities.browse.popular')}>
          {topCrews.map((c, i) => (
            <CrewCard
              key={c.id}
              crew={c}
              joined={joinedIds.has(c.id)}
              onPress={() => onOpen(c.slug)}
              selected={c.slug === selectedSlug}
              direction={i % 2 === 0 ? -1 : 1}
            />
          ))}
        </Section>
      )}

      {!searching && (trending.data?.length ?? 0) > 0 && (
        <Section title={t('communities.browse.trending')}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.sideways}
          >
            {trending.data?.map((c, i) => (
              <TrendingCard
                key={c.id}
                crew={c}
                activePeople={c.activePeople}
                onPress={() => onOpen(c.slug)}
                direction={i % 2 === 0 ? -1 : 1}
              />
            ))}
          </ScrollView>
        </Section>
      )}

      <Section title={showTop ? t('communities.browse.more') : t('communities.browse.all')}>
        <View
          style={styles.chips}
          accessibilityRole="radiogroup"
          accessibilityLabel={t('communities.browse.sortLabel')}
        >
          {BROWSE_SORTS.map((s) => (
            <Chip
              key={s}
              label={t(`communities.browse.sorts.${s}`)}
              selected={sort === s}
              onPress={() => {
                setSort(s);
                setLimit(PAGE_SIZE);
              }}
            />
          ))}
        </View>
        <CrewResults
          crews={rest}
          pending={list.isPending}
          failed={list.isError}
          joinedIds={joinedIds}
          onOpen={onOpen}
          selectedSlug={selectedSlug}
        />
        {hasMore && (
          <Button
            label={t('communities.browse.showMore')}
            variant="secondary"
            loading={list.isFetching}
            onPress={() => setLimit((l) => l + PAGE_SIZE)}
          />
        )}
      </Section>
    </>
  );
}

/** City: your own city's top crews first, then every other place with City crews. */
function CityPlaces({
  myCity,
  onBrowse,
  joinedIds,
  onOpen,
  selectedSlug,
}: Shared & { myCity: string | null; onBrowse: (kind: BrowseKind, place?: string) => void }) {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const searching = search.trim().length > 0;
  const counts = useCommunityCounts();
  const mine = useBrowseCommunities({
    kind: 'city',
    city: myCity,
    sort: 'members',
    limit: TOP_COUNT,
    enabled: !!myCity,
  });
  const found = useBrowseCommunities({
    kind: 'city',
    search,
    sort: 'members',
    limit: 50,
    enabled: searching,
  });
  const places = cityPlaces(counts.data ?? [], myCity);

  return (
    <>
      <Input
        label={t('communities.browse.search')}
        value={search}
        onChangeText={setSearch}
        autoCorrect={false}
        returnKeyType="search"
      />
      {searching ? (
        <CrewResults
          crews={found.data ?? []}
          pending={found.isPending}
          failed={found.isError}
          joinedIds={joinedIds}
          onOpen={onOpen}
          selectedSlug={selectedSlug}
        />
      ) : (
        <>
          {myCity && (mine.data?.length ?? 0) > 0 && (
            <Section
              title={t('communities.browse.yourCity', { city: myCity })}
              action={{
                label: t('communities.seeAll'),
                accessibilityLabel: t('communities.browse.seeCity', { city: myCity }),
                onPress: () => onBrowse('city', myCity),
              }}
            >
              {mine.data?.map((c, i) => (
                <CrewCard
                  key={c.id}
                  crew={c}
                  joined={joinedIds.has(c.id)}
                  onPress={() => onOpen(c.slug)}
                  selected={c.slug === selectedSlug}
                  direction={i % 2 === 0 ? -1 : 1}
                />
              ))}
            </Section>
          )}
          {places.length > 0 && (
            <Section title={t('communities.browse.otherCities')}>
              <Card flush>
                {places.map((p, i) => (
                  <View key={p.city}>
                    {i > 0 && <Divider />}
                    <ListRow
                      title={p.city}
                      meta={`${gateCode(p.city)} · ${t('communities.crewCount', { count: p.crews })}`}
                      icon="city"
                      onPress={() => onBrowse('city', p.city)}
                    />
                  </View>
                ))}
              </Card>
            </Section>
          )}
          {counts.isPending && <ActivityIndicator color={colors.navy} />}
          {counts.isError && <Text variant="body">{t('common.error')}</Text>}
          {counts.isSuccess && places.length === 0 && (mine.data?.length ?? 0) === 0 && (
            <Card>
              <Text variant="body" color="muted">
                {t('communities.browse.empty')}
              </Text>
            </Card>
          )}
        </>
      )}
    </>
  );
}

/** Your crews: the ones you've joined, or the ones you run (owner or admin). */
function JoinedCrews({ joinedIds, onOpen, selectedSlug }: Shared) {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<'joined' | 'mine'>('joined');
  const [search, setSearch] = useState('');
  const memberships = useMyMemberships();
  const ownedIds = [...(memberships.data?.entries() ?? [])]
    .filter(([, role]) => role === 'owner' || role === 'moderator')
    .map(([id]) => id);
  const list = useCommunities(search, filter, {
    city: null,
    ownedIds,
    joinedIds: [...joinedIds],
  });

  return (
    <>
      <Input
        label={t('communities.browse.search')}
        value={search}
        onChangeText={setSearch}
        autoCorrect={false}
        returnKeyType="search"
      />
      <View style={styles.chips} accessibilityRole="radiogroup">
        {(['joined', 'mine'] as const).map((f) => (
          <Chip
            key={f}
            label={t(`communities.browse.joinedFilters.${f}`, {
              count: f === 'joined' ? joinedIds.size : ownedIds.length,
            })}
            selected={filter === f}
            onPress={() => setFilter(f)}
          />
        ))}
      </View>
      <CrewResults
        crews={list.data ?? []}
        pending={list.isPending}
        failed={list.isError}
        joinedIds={joinedIds}
        onOpen={onOpen}
        selectedSlug={selectedSlug}
        empty={
          filter === 'mine' && ownedIds.length === 0
            ? t('communities.emptyMine')
            : t('communities.empty')
        }
      />
    </>
  );
}

function CrewResults({
  crews,
  pending,
  failed,
  empty,
  ...board
}: Shared & { crews: Community[]; pending: boolean; failed: boolean; empty?: string }) {
  const { t } = useTranslation();
  if (pending) return <ActivityIndicator color={colors.navy} />;
  if (failed) return <Text variant="body">{t('common.error')}</Text>;
  if (crews.length === 0) {
    return (
      <Card>
        <Text variant="body" color="muted">
          {empty ?? t('communities.browse.empty')}
        </Text>
      </Card>
    );
  }
  return <CrewBoard crews={crews} {...board} />;
}

const styles = StyleSheet.create({
  stack: { gap: space[6] },
  intro: { gap: space[2] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  sideways: { gap: space[3], paddingVertical: space[2], paddingHorizontal: space[1] },
});
