import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Button, Card, Notice, Text } from '@/components/ds';
import { colors, radius, space } from '@/theme/tokens';

import type { OccupationRow, OccupationStats } from '../occupations';
import { toMonths } from '../stats';
import { Sheet } from './Sheet';

type Props = {
  subclass: string;
  row: OccupationRow | null;
  /** Every shared grant on this visa in the last 12 months, for comparison. */
  all: OccupationStats['all'];
  wide: boolean;
  onClose: () => void;
};

/** One occupation on one visa: figures, a comparison with all members, and posts. */
export function OccupationDetail({ subclass, row, all, wide, onClose }: Props) {
  const { t } = useTranslation();
  if (!row) return null;
  const w = row.wait_days;
  const mine = w ? toMonths(w.median) : null;
  const everyone = all ? toMonths(all.median) : null;
  const longest = Math.max(mine ?? 0, everyone ?? 0, 0.1);

  return (
    <Sheet
      visible
      eyebrow={t('occupations.detailEyebrow', { subclass, code: row.code })}
      title={row.title}
      onClose={onClose}
    >
      <ScrollView contentContainerStyle={styles.stack}>
        <View style={styles.tiles}>
          <Tile value={String(row.waiting)} label={t('visaStats.waitingNow')} />
          <Tile
            value={mine != null ? String(mine) : t('occupations.noWait')}
            label={t('occupations.typicalWaitMonths')}
            highlight
          />
          <Tile value={String(row.granted)} label={t('occupations.granted12m')} />
        </View>
        <Text variant="meta" color="muted" align={wide ? 'left' : 'center'}>
          {t('occupations.detailSummary', { count: row.people, subclass })}
          {w
            ? ` ${t('occupations.detailHalf', { p25: toMonths(w.p25), p75: toMonths(w.p75) })}`
            : ` ${t('occupations.detailNoWait')}`}
        </Text>

        {mine != null && everyone != null ? (
          <Card>
            <Text variant="label" color="rust" accessibilityRole="header">
              {t('occupations.compareTitle', { subclass })}
            </Text>
            <Bar
              label={t('occupations.compareThis')}
              months={mine}
              share={mine / longest}
              tone="tangerine"
            />
            <Bar
              label={t('occupations.compareAll', { subclass })}
              months={everyone}
              share={everyone / longest}
              tone="sky"
            />
          </Card>
        ) : null}

        <Notice
          tone="sky"
          eyebrow={t('visaStats.notOfficialEyebrow')}
          body={t('occupations.detailNotice')}
        />
        <Button
          label={t('occupations.seePosts')}
          accessibilityLabel={t('occupations.seePostsA11y', { subclass })}
          variant="dark"
          onPress={() => {
            onClose();
            router.push({
              pathname: '/visa-posts',
              params: { subclass, occupation: row.code },
            });
          }}
        />
      </ScrollView>
    </Sheet>
  );
}

function Tile({
  value,
  label,
  highlight = false,
}: {
  value: string;
  label: string;
  highlight?: boolean;
}) {
  return (
    <View
      style={[styles.tile, highlight && styles.tileHighlight]}
      accessible
      accessibilityLabel={`${value} ${label}`}
    >
      <Text variant="heading" numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text variant="meta" color={highlight ? 'navy' : 'muted'} numberOfLines={3}>
        {label}
      </Text>
    </View>
  );
}

function Bar({
  label,
  months,
  share,
  tone,
}: {
  label: string;
  months: number;
  share: number;
  tone: 'tangerine' | 'sky';
}) {
  const { t } = useTranslation();
  const value = t('occupations.months', { months });
  return (
    <View style={styles.bar} accessible accessibilityLabel={`${label}: ${value}`}>
      <View style={styles.barHead}>
        <Text variant="meta">{label}</Text>
        <Text variant="meta">{value}</Text>
      </View>
      <View style={styles.track}>
        <View
          style={[
            styles.fill,
            { width: `${Math.round(share * 100)}%`, backgroundColor: colors[tone] },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space[4], paddingBottom: space[6] },
  tiles: { flexDirection: 'row', gap: space[2] },
  tile: {
    flex: 1,
    gap: space[1],
    backgroundColor: colors.card,
    borderRadius: radius.ticket,
    padding: space[3],
    minHeight: 80,
  },
  tileHighlight: { backgroundColor: colors.tangerine },
  bar: { gap: space[1] },
  barHead: { flexDirection: 'row', justifyContent: 'space-between' },
  track: {
    height: 14,
    borderRadius: radius.pill,
    backgroundColor: colors.paper,
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: radius.pill },
});
