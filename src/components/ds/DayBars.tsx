import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, space } from '@/theme/tokens';

import { Text } from './Text';

export type DayBarsProps = {
  /** Oldest first. `count: null` is a day with no figure, drawn as a gap. */
  days: { key: string; label: string; count: number | null }[];
  /** Read out for the whole chart, e.g. "Sign-ups per day, last 30 days: 12 in total". */
  accessibilityLabel: string;
  /** "3 on 10 Dec", for the day that's picked (the last one to start with). */
  captionFor: (day: { label: string; count: number | null }) => string;
};

const HEIGHT = 96;

/** One small column per day. Tap or hover a day to read its number. */
export function DayBars({ days, accessibilityLabel, captionFor }: DayBarsProps) {
  const [picked, setPicked] = useState<string | null>(null);
  const max = Math.max(1, ...days.map((d) => d.count ?? 0));
  const current = days.find((d) => d.key === picked) ?? days.at(-1);
  if (!current) return null;

  return (
    <View style={styles.wrap} accessible accessibilityLabel={accessibilityLabel}>
      <View style={styles.row}>
        <Text variant="meta" color="muted">
          {captionFor(current)}
        </Text>
        <Text variant="label" color="muted">
          {max}
        </Text>
      </View>
      <View style={styles.plot}>
        {days.map((d) => (
          <Pressable
            key={d.key}
            style={styles.slot}
            onPress={() => setPicked(d.key)}
            onHoverIn={() => setPicked(d.key)}
          >
            {d.count ? (
              <View
                style={[
                  styles.bar,
                  { height: Math.max(3, (d.count / max) * HEIGHT) },
                  d.key !== current.key && styles.quiet,
                ]}
              />
            ) : null}
          </Pressable>
        ))}
      </View>
      <View style={styles.row}>
        <Text variant="label" color="muted">
          {days[0].label}
        </Text>
        <Text variant="label" color="muted">
          {days.at(-1)?.label}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space[2] },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  plot: {
    height: HEIGHT + 1,
    flexDirection: 'row',
    gap: 2,
    borderTopWidth: 1,
    borderTopColor: colors.rule,
    borderBottomWidth: 1,
    borderBottomColor: colors.muted,
  },
  slot: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  bar: {
    width: '100%',
    maxWidth: 24,
    backgroundColor: colors.rust,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  quiet: { opacity: 0.6 },
});
