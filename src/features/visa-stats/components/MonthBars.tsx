import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ds';
import { colors, fonts, radius, space } from '@/theme/tokens';

import { formatMonth, formatMonthShort, type MonthLodged } from '../stats';

type Props = {
  months: MonthLodged[];
  /** My month lodged ("2026-08"), highlighted. Only I see it. */
  mine?: string | null;
  /** Desktop: room to write both counts on each row. */
  wide?: boolean;
};

/**
 * One row per month lodged: granted (teal) then still waiting (tangerine), on a shared
 * scale. The database only sends months that 5 or more members lodged in.
 */
export function MonthBars({ months, mine, wide = false }: Props) {
  const { t } = useTranslation();
  const max = Math.max(1, ...months.map((m) => m.waiting + m.granted));

  return (
    <View style={styles.stack}>
      <View style={styles.legend}>
        <Key color="tangerine" label={t('visaStats.legendWaiting')} />
        <Key color="teal" label={t('visaStats.legendGranted')} />
        {mine ? <Key color="sunshine" label={t('visaStats.you')} /> : null}
      </View>
      {months.map((m) => {
        const isMine = m.month === mine;
        return (
          <View
            key={m.month}
            style={styles.row}
            accessible
            accessibilityLabel={t('visaStats.monthA11y', {
              month: formatMonth(m.month),
              waiting: m.waiting,
              granted: m.granted,
              you: isMine ? t('visaStats.monthA11yYou') : '',
            })}
          >
            <View style={[styles.label, isMine && styles.mine]}>
              <Text variant="label">{formatMonthShort(m.month)}</Text>
            </View>
            <View style={styles.track}>
              {m.granted > 0 && (
                <View
                  style={[styles.bar, { width: `${(m.granted / max) * 100}%` }, styles.granted]}
                />
              )}
              {m.waiting > 0 && (
                <View
                  style={[styles.bar, { width: `${(m.waiting / max) * 100}%` }, styles.waiting]}
                />
              )}
            </View>
            {wide ? (
              <Text variant="meta" color="muted" style={styles.countWide}>
                {t('visaStats.monthCounts', { waiting: m.waiting, granted: m.granted })}
              </Text>
            ) : (
              <Text variant="meta" style={styles.count}>
                {m.waiting}
              </Text>
            )}
          </View>
        );
      })}
    </View>
  );
}

function Key({ color, label }: { color: 'tangerine' | 'teal' | 'sunshine'; label: string }) {
  return (
    <View style={styles.key}>
      <View style={[styles.swatch, { backgroundColor: colors[color] }]} />
      <Text variant="meta" color="muted">
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space[3] },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space[4], rowGap: space[1] },
  key: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  swatch: { width: 12, height: 12, borderRadius: 3 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[2], minHeight: 26 },
  label: { width: 62, paddingVertical: 3, paddingLeft: space[1], borderRadius: radius.stamp / 2 },
  mine: { backgroundColor: colors.sunshine },
  track: { flex: 1, flexDirection: 'row', gap: 2, height: 18, overflow: 'hidden' },
  bar: { height: '100%', minWidth: 3, borderRadius: radius.stamp / 2 },
  granted: { backgroundColor: colors.teal },
  waiting: { backgroundColor: colors.tangerine },
  count: { width: 40, textAlign: 'right', fontFamily: fonts.sans900 },
  countWide: { width: 150, textAlign: 'right' },
});
