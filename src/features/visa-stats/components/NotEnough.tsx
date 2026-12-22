import { useTranslation } from 'react-i18next';
import { Platform, Share, StyleSheet, View } from 'react-native';

import { Button, Card, Postmark, Text } from '@/components/ds';
import { WEBSITE_URL } from '@/lib/storeLinks';
import { colors, radius, space } from '@/theme/tokens';

/** The web can only share where the browser offers a share sheet. */
const canShare =
  Platform.OS !== 'web' || (typeof navigator !== 'undefined' && 'share' in navigator);

/**
 * Fewer than 5 members have shared this visa: no figures, an outline of what's coming,
 * and a way to bring more people in. Never says how many have shared.
 */
export function NotEnough({ subclass }: { subclass: string }) {
  const { t } = useTranslation();

  const invite = () => {
    void Share.share({
      message: t('visaStats.inviteMessage', { subclass, url: WEBSITE_URL }),
    }).catch(() => undefined);
  };

  return (
    <View style={styles.stack}>
      <Card style={styles.center}>
        <Postmark
          ink="rust"
          size={84}
          lines={[
            { text: t('visaStats.comingSoon1'), style: 'mono' },
            { text: t('visaStats.comingSoon2'), style: 'mono' },
          ]}
        />
        <Text variant="heading" align="center" accessibilityRole="header">
          {t('visaStats.notEnoughTitle')}
        </Text>
        <Text variant="body" color="muted" align="center">
          {t('visaStats.notEnoughBody', { subclass })}
        </Text>
      </Card>

      <View style={styles.group}>
        <Text variant="label" color="muted">
          {t('visaStats.previewTitle')}
        </Text>
        <View style={styles.ghost} aria-hidden>
          <View style={styles.tiles}>
            <View style={styles.tile} />
            <View style={styles.tile} />
            <View style={styles.tile} />
          </View>
          {[82, 64, 90, 48].map((w) => (
            <View key={w} style={[styles.line, { width: `${w}%` }]} />
          ))}
          <View style={styles.bars}>
            {[20, 45, 80, 100, 70, 40, 20].map((h, i) => (
              <View key={i} style={[styles.bar, { height: `${h}%` }]} />
            ))}
          </View>
        </View>
        <Text variant="meta" color="muted">
          {t('visaStats.previewBody')}
        </Text>
      </View>

      {canShare ? (
        <View style={styles.invite}>
          <Text variant="heading">{t('visaStats.inviteTitle', { subclass })}</Text>
          <Text variant="body">{t('visaStats.inviteBody', { subclass })}</Text>
          <Button label={t('visaStats.inviteButton')} variant="dark" onPress={invite} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space[5] },
  group: { gap: space[3] },
  center: { alignItems: 'center' },
  ghost: {
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.perforation,
    borderRadius: radius.card,
    padding: space[4],
    gap: space[2],
  },
  tiles: { flexDirection: 'row', gap: space[2], marginBottom: space[2] },
  tile: { flex: 1, height: 52, borderRadius: radius.stamp + 4, backgroundColor: colors.paper },
  line: { height: 14, borderRadius: radius.stamp / 2, backgroundColor: colors.rule },
  bars: {
    height: 70,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: space[2],
    marginTop: space[2],
  },
  bar: {
    flex: 1,
    backgroundColor: colors.rule,
    borderTopLeftRadius: radius.stamp / 2,
    borderTopRightRadius: radius.stamp / 2,
  },
  invite: {
    backgroundColor: colors.sunshine,
    borderRadius: radius.card,
    padding: space[4],
    gap: space[3],
  },
});
