import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';

import { Text } from '@/components/ds';
import { colors, space } from '@/theme/tokens';

import { formatMonthShort, toMonths } from '../stats';

const HEIGHT = 120;
const PAD = 10;
/** Room on the left for the "5 mo" labels. */
const GUTTER = 60;

type Point = { month: string; median_days: number | null };

type Props = {
  /** Typical wait by month granted, oldest first; null where under 5 grants. */
  points: Point[];
  accessibilityLabel: string;
};

/** Typical wait by month granted. Months without enough grants leave a gap. */
export function TrendChart({ points, accessibilityLabel }: Props) {
  const { t } = useTranslation();
  const [width, setWidth] = useState(0);
  const values = points.map((p) => (p.median_days == null ? null : toMonths(p.median_days)));
  const known = values.filter((v): v is number => v != null);
  if (known.length === 0) return null;

  // Two gridlines on half months around the data.
  let lo = Math.floor(Math.min(...known) * 2) / 2;
  let hi = Math.ceil(Math.max(...known) * 2) / 2;
  if (hi === lo) {
    lo = Math.max(0, lo - 0.5);
    hi += 0.5;
  }
  const plotW = Math.max(0, width - GUTTER);
  const x = (i: number) =>
    GUTTER + (points.length === 1 ? plotW / 2 : (i / (points.length - 1)) * plotW);
  const y = (v: number) => PAD + ((hi - v) / (hi - lo)) * (HEIGHT - 2 * PAD);

  // Split the line where a month is missing.
  const runs: string[] = [];
  let run: string[] = [];
  values.forEach((v, i) => {
    if (v == null) {
      if (run.length) runs.push(run.join(' '));
      run = [];
    } else {
      run.push(`${x(i).toFixed(1)},${y(v).toFixed(1)}`);
    }
  });
  if (run.length) runs.push(run.join(' '));

  // Dashed bridges over the gaps, from the last known month to the next one.
  // They draw no point for the missing months, so no figure is shown for them.
  const bridges: { x1: number; y1: number; x2: number; y2: number }[] = [];
  let prev: number | null = null;
  values.forEach((v, i) => {
    if (v == null) return;
    const p = prev;
    const pv = p == null ? null : values[p];
    if (p != null && pv != null && i - p > 1) {
      bridges.push({ x1: x(p), y1: y(pv), x2: x(i), y2: y(v) });
    }
    prev = i;
  });
  const lastIndex = values.length - 1 - [...values].reverse().findIndex((v) => v != null);
  const last = values[lastIndex];

  const first = points[0]?.month;
  const end = points[points.length - 1]?.month;

  return (
    <View style={styles.stack}>
      <View
        style={styles.chart}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        accessible
        accessibilityRole="image"
        accessibilityLabel={accessibilityLabel}
      >
        {width > 0 && (
          <Svg width={width} height={HEIGHT}>
            {[hi, lo].map((v) => (
              <Line
                key={v}
                x1={GUTTER}
                x2={width}
                y1={y(v)}
                y2={y(v)}
                stroke={colors.rule}
                strokeDasharray="3 4"
              />
            ))}
            {bridges.map((b) => (
              <Line
                key={`${b.x1}-${b.x2}`}
                {...b}
                stroke={colors.tangerine}
                strokeWidth={2}
                strokeDasharray="4 5"
                strokeLinecap="round"
              />
            ))}
            {runs.map((pts) =>
              pts.includes(' ') ? (
                <Polyline
                  key={pts}
                  points={pts}
                  fill="none"
                  stroke={colors.tangerine}
                  strokeWidth={3}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ) : (
                <Circle
                  key={pts}
                  cx={Number(pts.split(',')[0])}
                  cy={Number(pts.split(',')[1])}
                  r={3}
                  fill={colors.tangerine}
                />
              ),
            )}
            {last != null && <Circle cx={x(lastIndex)} cy={y(last)} r={5} fill={colors.navy} />}
          </Svg>
        )}
        {[hi, lo].map((v) => (
          <Text key={v} variant="label" color="muted" style={[styles.tick, { top: y(v) - 7 }]}>
            {t('visaStats.monthsShort', { months: v })}
          </Text>
        ))}
      </View>
      <View style={styles.axis}>
        <Text variant="label" color="muted">
          {first ? formatMonthShort(first) : ''}
        </Text>
        <Text variant="label" color="muted">
          {end ? formatMonthShort(end) : ''}
        </Text>
      </View>
      {bridges.length > 0 ? (
        <Text variant="meta" color="muted">
          {t('visaStats.trendGaps')}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space[2] },
  chart: { height: HEIGHT },
  tick: { position: 'absolute', left: 0 },
  axis: { flexDirection: 'row', justifyContent: 'space-between', paddingLeft: GUTTER },
});
