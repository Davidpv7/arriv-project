import { StyleSheet, View } from 'react-native';

import { colors, fonts, radius, rotate, space, type FillColor } from '@/theme/tokens';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export type BadgeStampProps = {
  label: string;
  icon: IconName;
  fill?: FillColor;
  /** Alternate across a row so it looks hand-placed. */
  direction?: 1 | -1;
};

/** A badge Arriv gave someone, as a small perforated stamp for the passport cover. */
export function BadgeStamp({ label, icon, fill = 'sunshine', direction = 1 }: BadgeStampProps) {
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={label}
      style={[styles.stamp, { backgroundColor: colors[fill], transform: rotate('sm', direction) }]}
    >
      <Icon name={icon} size={18} />
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

/** The small version that sits beside a name on posts and comments. Never rotated. */
export function NameTag({ label }: { label: string }) {
  return (
    <View style={styles.tag}>
      <Text variant="label" style={styles.tagText}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  stamp: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    paddingHorizontal: space[3],
    paddingVertical: space[1],
    borderRadius: radius.stamp,
    borderWidth: 3,
    borderStyle: 'dotted',
    borderColor: colors.navy,
  },
  label: { fontFamily: fonts.sans900, fontSize: 14, lineHeight: 18 },
  tag: {
    flexShrink: 0,
    backgroundColor: colors.tangerine,
    borderRadius: radius.postcard,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  tagText: { fontSize: 11, lineHeight: 16 },
});
