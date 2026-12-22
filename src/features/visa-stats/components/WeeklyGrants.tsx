import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ds';
import { formatDay } from '@/features/journey/rules';
import { todayIso } from '@/features/profile/places';
import { colors, radius, space } from '@/theme/tokens';

const HEIGHT = 72;

type Props = {
  /** Grants per week, oldest first; the last week ends today. */
  weeks: number[];
  accessibilityLabel: string;
  today?: string;
};

/** "2026-12-22" minus days -> "1 Oct". */
const dayShort = (iso: string, minusDays: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - minusDays);
  return formatDay(d.toISOString().slice(0, 10)).replace(/ \d{4}$/, '');
};

/**
 * Grants per week with each week's count on top, the dates it covers, and the total.
 * The database sends it only once the 12 weeks hold 5 or more grants.
 */
export function WeeklyGrants({ weeks, accessibilityLabel, today = todayIso() }: Props) {
  const { t } = useTranslation();
  const max = Math.max(1, ...weeks);
  const total = weeks.reduce((a, b) => a + b, 0);
  // The oldest week starts 7 × 12 − 1 days before today.
  const start = dayShort(today, weeks.length * 7 - 1);

  return (
    <View style={styles.stack}>
      <View
        style={styles.chart}
        accessible
        accessibilityRole="image"
        accessibilityLabel={accessibilityLabel}
      >
        {weeks.map((n, i) => (
          <View key={i} style={styles.slot}>
            {n > 0 ? (
              <Text variant="label" color="muted" align="center">
                {n}
              </Text>
            ) : null}
            <View
              style={[
                styles.bar,
                n === 0 ? styles.empty : { height: Math.max(6, (n / max) * HEIGHT) },
              ]}
            />
          </View>
        ))}
      </View>
      <View style={styles.axis} aria-hidden>
        <Text variant="label" color="muted">
          {start}
        </Text>
        <Text variant="label" color="muted">
          {t('visaStats.thisWeek')}
        </Text>
      </View>
      <Text variant="meta" color="muted">
        {t('visaStats.weeklyTotal', { count: total, from: start })}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space[2] },
  chart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: space[1],
    height: HEIGHT + 18,
    borderBottomWidth: 1,
    borderBottomColor: colors.rule,
  },
  slot: { flex: 1, justifyContent: 'flex-end', gap: 2 },
  bar: {
    backgroundColor: colors.teal,
    borderTopLeftRadius: radius.stamp / 2,
    borderTopRightRadius: radius.stamp / 2,
  },
  empty: { height: 2, backgroundColor: colors.rule },
  axis: { flexDirection: 'row', justifyContent: 'space-between' },
});
