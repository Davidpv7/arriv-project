import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ds';
import { colors, fonts, radius, rotate, space } from '@/theme/tokens';

import { formatMonth, toMonths, type MyWait } from '../stats';

type Props = {
  me: MyWait;
  subclass: string;
  /** The typical wait in days, when there's one to compare with. */
  medianDays?: number | null;
};

/** My own dates for this visa, on the navy board. Only I see this card. */
export function YouCard({ me, subclass, medianDays }: Props) {
  const { t } = useTranslation();
  const months = toMonths(me.days);
  const title = me.granted
    ? t('visaStats.youGrantedTitle', { month: formatMonth(me.lodgedMonth), months })
    : t('visaStats.youWaitingTitle', { month: formatMonth(me.lodgedMonth), months });
  const body =
    medianDays != null
      ? t('visaStats.youCompare', { months: toMonths(medianDays) })
      : t('visaStats.youFirst', { subclass });

  return (
    <View style={styles.card}>
      <View style={[styles.mark, { transform: rotate('lg', -1) }]} aria-hidden>
        <Text variant="label" color="sunshine">
          {t('visaStats.you')}
        </Text>
      </View>
      <View style={styles.text}>
        <Text variant="body" color="onNavy" style={styles.title}>
          {title}
        </Text>
        <Text variant="meta" color="onNavyMuted">
          {body} {t('visaStats.youPrivate')}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.navy,
    borderRadius: radius.ticket,
    padding: space[4],
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[4],
  },
  mark: {
    width: 52,
    height: 52,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.sunshine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: 2 },
  title: { fontFamily: fonts.sans900 },
});
