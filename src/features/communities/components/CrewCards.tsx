import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { DepartureBoard, DepartureRow, Icon, Stamp, Text } from '@/components/ds';
import type { Community } from '@/features/communities/api';
import { showsTalkingCount } from '@/features/communities/browse';
import { asStampColor, communityCode, gateCode } from '@/features/feed/format';
import { colors, radius, rotate, shadow, space } from '@/theme/tokens';

type CrewCardProps = {
  crew: Community;
  joined: boolean;
  onPress: () => void;
  selected?: boolean;
  /** Alternates the stamp's tilt down a list. */
  direction?: 1 | -1;
};

/** A crew as a card: its stamp, name, members and gate. The top crews on a browse page. */
export function CrewCard({
  crew,
  joined,
  onPress,
  selected = false,
  direction = 1,
}: CrewCardProps) {
  const { t } = useTranslation();
  const gate = gateCode(crew.city);
  const status = joined ? t('board.joined') : crew.is_private ? t('board.private') : null;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="link"
      accessibilityState={{ selected }}
      accessibilityLabel={[
        crew.name,
        t('communities.onBoard', { count: crew.member_count }),
        t('communities.gate', { code: gate }),
        status,
      ]
        .filter(Boolean)
        .join(', ')}
      style={({ pressed, hovered }) => [
        styles.card,
        (selected || hovered) && styles.selected,
        pressed && styles.pressed,
      ]}
    >
      <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <Stamp
          label={communityCode(crew)}
          fill={asStampColor(crew.stamp_color)}
          tilt="md"
          direction={direction}
        />
      </View>
      <View style={styles.text}>
        <Text variant="heading" numberOfLines={2}>
          {crew.name}
        </Text>
        <Text variant="meta" color="muted">
          {t('communities.onBoard', { count: crew.member_count })} ·{' '}
          {t('communities.gate', { code: gate })}
        </Text>
      </View>
      {status ? (
        <Text variant="label" color={joined ? 'teal' : 'muted'}>
          {status}
        </Text>
      ) : (
        <Icon name="chevronRight" size={20} color="muted" />
      )}
    </Pressable>
  );
}

/** A small card for the sideways "Trending this week" row. */
export function TrendingCard({
  crew,
  activePeople,
  onPress,
  direction = 1,
}: {
  crew: Community;
  activePeople: number;
  onPress: () => void;
  direction?: 1 | -1;
}) {
  const { t } = useTranslation();
  const counted = showsTalkingCount(activePeople);
  const tag = counted ? t('communities.talking', { count: activePeople }) : t('communities.active');
  const spoken = counted
    ? t('communities.talkingSpoken', { count: activePeople })
    : t('communities.activeSpoken');
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="link"
      accessibilityLabel={`${crew.name}, ${spoken}, ${t('communities.onBoard', { count: crew.member_count })}`}
      style={({ pressed }) => [styles.small, pressed && styles.pressed]}
    >
      <View style={[styles.tag, { transform: rotate('sm', direction) }]}>
        <Text variant="label">{tag}</Text>
      </View>
      <Text variant="heading" numberOfLines={2} style={styles.smallName}>
        {crew.name}
      </Text>
      <Text variant="meta" color="muted">
        {t('communities.onBoard', { count: crew.member_count })}
      </Text>
    </Pressable>
  );
}

/** One type of crew on the Communities tab: a small rectangle with its colour, name and count. */
export function KindChip({
  fill,
  title,
  count,
  spokenCount,
  onPress,
}: {
  fill: 'sky' | 'tangerine' | 'sunshine';
  title: string;
  count: number | null;
  spokenCount: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="link"
      accessibilityLabel={count === null ? title : `${title}, ${spokenCount}`}
      style={({ pressed, hovered }) => [
        styles.kind,
        hovered && styles.selected,
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.kindDot, { backgroundColor: colors[fill] }]} />
      <Text variant="meta" style={styles.kindName} numberOfLines={1}>
        {title}
      </Text>
      {count !== null && (
        <Text variant="label" color="muted">
          {count}
        </Text>
      )}
    </Pressable>
  );
}

/** The long "Your crews" button: a few of your crews' stamps, what you've joined and manage. */
export function YourCrewsButton({
  stamps,
  title,
  meta,
  onPress,
}: {
  stamps: { name: string; stamp_color: string }[];
  title: string;
  meta: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="link"
      accessibilityLabel={`${title}, ${meta}`}
      style={({ pressed, hovered }) => [
        styles.yours,
        hovered && styles.selected,
        pressed && styles.pressed,
      ]}
    >
      {stamps.length > 0 && (
        <View
          style={styles.miniStamps}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
        >
          {stamps.slice(0, 3).map((c, i) => (
            <View
              key={`${c.name}-${i}`}
              style={[
                styles.miniStamp,
                i > 0 && styles.miniOverlap,
                {
                  backgroundColor: colors[asStampColor(c.stamp_color)],
                  transform: rotate('md', i % 2 === 0 ? -1 : 1),
                },
              ]}
            />
          ))}
        </View>
      )}
      <View style={styles.text}>
        <Text variant="heading">{title}</Text>
        <Text variant="meta" color="muted">
          {meta}
        </Text>
      </View>
      <Icon name="chevronRight" size={20} color="muted" />
    </Pressable>
  );
}

/** Crews on the navy departures board. `status` replaces the usual Joined / Private / Board. */
export function CrewBoard({
  crews,
  joinedIds,
  onOpen,
  selectedSlug,
  status,
  statusColumn,
}: {
  crews: Community[];
  joinedIds: ReadonlySet<string>;
  onOpen: (slug: string) => void;
  selectedSlug?: string | null;
  status?: (crew: Community) => { label: string; spoken: string };
  statusColumn?: string;
}) {
  const { t } = useTranslation();
  return (
    <DepartureBoard
      accessibilityLabel={t('communities.boardLabel')}
      columns={{
        crew: t('board.crew'),
        gate: t('board.gate'),
        status: statusColumn ?? t('board.status'),
      }}
    >
      {crews.map((c, i) => {
        const joined = joinedIds.has(c.id);
        const usual = joined
          ? t('board.joined')
          : c.is_private
            ? t('board.private')
            : t('board.boardAction');
        const custom = status?.(c);
        const gate = gateCode(c.city);
        return (
          <DepartureRow
            key={c.id}
            name={c.name}
            gate={gate}
            joined={joined}
            statusLabel={custom?.label ?? usual}
            isLast={i === crews.length - 1}
            onPress={() => onOpen(c.slug)}
            selected={c.slug === selectedSlug}
            accessibilityLabel={`${c.name}, ${t('communities.gate', { code: gate })}, ${t('communities.onBoard', { count: c.member_count })}, ${custom?.spoken ?? usual}`}
          />
        );
      })}
    </DepartureBoard>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    minHeight: 84,
    paddingVertical: space[3],
    paddingHorizontal: space[4],
    backgroundColor: colors.card,
    borderRadius: radius.ticket,
    ...shadow.paper,
  },
  text: { flex: 1, gap: 2 },
  selected: { backgroundColor: colors.paper, borderWidth: 2, borderColor: colors.navy },
  pressed: { opacity: 0.85 },
  small: {
    width: 168,
    gap: space[2],
    padding: space[3],
    backgroundColor: colors.card,
    borderRadius: radius.ticket,
    ...shadow.paper,
  },
  tag: {
    alignSelf: 'flex-start',
    paddingHorizontal: space[2],
    paddingVertical: space[1],
    backgroundColor: colors.sunshine,
    borderRadius: radius.stamp,
  },
  smallName: { fontSize: 16, lineHeight: 20 },
  kind: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    minHeight: 48,
    paddingHorizontal: space[4],
    backgroundColor: colors.card,
    borderRadius: radius.stamp,
    ...shadow.paper,
  },
  kindDot: {
    width: 12,
    height: 12,
    borderRadius: 3,
    borderWidth: 1.5,
    borderColor: colors.navy,
  },
  kindName: { flex: 1, fontSize: 15 },
  yours: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[4],
    minHeight: 68,
    paddingVertical: space[3],
    paddingHorizontal: space[4],
    backgroundColor: colors.card,
    borderRadius: radius.ticket,
    ...shadow.paper,
  },
  miniStamps: { flexDirection: 'row', paddingLeft: space[1] },
  miniStamp: {
    width: 26,
    height: 30,
    borderRadius: 6,
    borderWidth: 2,
    borderStyle: 'dotted',
    borderColor: colors.navy,
  },
  miniOverlap: { marginLeft: -10 },
});
