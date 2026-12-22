import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ds';
import { colors, radius, space } from '@/theme/tokens';

const HEIGHT = 130;
/** Nine bars: 0, 1, ... 7 months, then 8 or more. */
const BINS = 9;

type Props = {
  /** Grants per whole month waited, from get_visa_stats().wait_months. */
  bins: number[];
  /** Where I am (in months), drawn as a line. Only I see it. */
  me?: { months: number; granted: boolean } | null;
  accessibilityLabel: string;
};

/** How long people waited: one bar per month of waiting. */
export function WaitChart({ bins, me, accessibilityLabel }: Props) {
  const { t } = useTranslation();
  const max = Math.max(1, ...bins);
  // My line sits inside my bar, in proportion to the part of the month I'm through.
  const at = me ? (Math.min(me.months, BINS - 0.01) / BINS) * 100 : null;

  return (
    <View style={styles.stack}>
      <View
        style={styles.chart}
        accessible
        accessibilityRole="image"
        accessibilityLabel={accessibilityLabel}
      >
        {bins.map((n, i) => (
          <View key={i} style={styles.slot}>
            <View
              style={[
                styles.bar,
                { height: n === 0 ? 2 : Math.max(6, (n / max) * (HEIGHT - 24)) },
                n === 0 && styles.empty,
              ]}
            />
          </View>
        ))}
        {at != null ? <View style={[styles.line, { left: `${at}%` }]} /> : null}
      </View>
      <View style={styles.axis} aria-hidden>
        {bins.map((_, i) => (
          <Text key={i} variant="label" color="muted" align="center" style={styles.tick}>
            {i === BINS - 1 ? t('visaStats.axisMonths') : i % 2 === 0 ? String(i) : ''}
          </Text>
        ))}
      </View>
      {me ? (
        <View style={styles.key}>
          <View style={styles.keyLine} />
          <Text variant="meta" color="muted">
            {me.granted
              ? t('visaStats.youWaited', { months: me.months })
              : t('visaStats.youSoFar', { months: me.months })}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space[2] },
  chart: {
    height: HEIGHT,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: space[1] + 2,
    borderBottomWidth: 1,
    borderBottomColor: colors.rule,
  },
  slot: { flex: 1, justifyContent: 'flex-end' },
  bar: {
    backgroundColor: colors.sky,
    borderTopLeftRadius: radius.stamp / 2,
    borderTopRightRadius: radius.stamp / 2,
  },
  empty: { backgroundColor: colors.rule },
  line: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 2,
    marginLeft: -1,
    backgroundColor: colors.navy,
  },
  key: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  keyLine: { width: 2, height: 14, backgroundColor: colors.navy },
  axis: { flexDirection: 'row', gap: space[1] + 2 },
  tick: { flex: 1 },
});
