import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ds';
import type { Milestone } from '@/features/journey/rules';
import { colors, fonts, radius, rotate, space, touchTarget } from '@/theme/tokens';

import { useOccupationList, useOccupationStats } from '../api';
import { isSkilledSubclass, myOccupationStatus } from '../occupations';
import { formatMonth, toMonths, type MyWait } from '../stats';

type Props = {
  me: MyWait;
  subclass: string;
  /** The typical wait in days, when there's one to compare with. */
  medianDays?: number | null;
  /** The stamp the dates come from, for its occupation (skilled visas only). */
  stamp?: Pick<Milestone, 'id' | 'occupation_code' | 'share_occupation'>;
};

/** My own dates for this visa, on the navy board. Only I see this card. */
export function YouCard({ me, subclass, medianDays, stamp }: Props) {
  const { t } = useTranslation();
  const code = isSkilledSubclass(subclass) ? (stamp?.occupation_code ?? null) : null;
  const occupationStats = useOccupationStats(subclass, !!code);
  const occupations = useOccupationList(!!code);
  const status = code ? myOccupationStatus(stamp, occupationStats.data) : 'none';
  const occupationTitle = occupations.data?.find((o) => o.code === code)?.title ?? code;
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
        {status !== 'none' ? (
          <Text variant="meta" color="sunshine">
            {t(`occupations.you.${status}`, { title: occupationTitle })}
          </Text>
        ) : null}
        <Text variant="meta" color="onNavyMuted">
          {body} {t('visaStats.youPrivate')}
        </Text>
        {status === 'notCounted' && stamp ? (
          <Pressable
            onPress={() => router.push(`/journey/${stamp.id}/edit`)}
            accessibilityRole="link"
            style={styles.link}
          >
            <Text variant="meta" color="sunshine" style={styles.linkText}>
              {t('occupations.you.countIt')}
            </Text>
          </Pressable>
        ) : null}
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
  link: { minHeight: touchTarget, justifyContent: 'center', alignSelf: 'flex-start' },
  linkText: { textDecorationLine: 'underline' },
});
