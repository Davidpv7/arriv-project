import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Button, Card, Chip, Divider, ListRow, Notice, Text } from '@/components/ds';
import { useNewStamp } from '@/features/journey/newStampStore';
import type { Milestone } from '@/features/journey/rules';
import { colors, space } from '@/theme/tokens';

import { useOccupationStats } from '../api';
import {
  OFFICIAL_OCCUPATION_LISTS_URL,
  sortOccupations,
  type OccupationRow,
  type OccupationSort,
} from '../occupations';
import { toMonths } from '../stats';
import { OccupationDetail } from './OccupationDetail';

type Props = {
  subclass: string;
  /** My visa stamp on this subclass, if I have one. */
  myStamp?: Pick<Milestone, 'id' | 'occupation_code' | 'share_occupation'>;
  wide: boolean;
};

/**
 * Skilled and employer visas: what members waited, by occupation. Listed only once 5
 * shared stamps have the same occupation; never ordered by speed.
 */
export function ByOccupation({ subclass, myStamp, wide }: Props) {
  const { t } = useTranslation();
  const query = useOccupationStats(subclass);
  const [sort, setSort] = useState<OccupationSort>('shared');
  const [open, setOpen] = useState<OccupationRow | null>(null);
  const mine = myStamp?.occupation_code ?? null;
  const rows = sortOccupations(query.data?.occupations ?? [], sort);

  const addMine = !myStamp?.share_occupation ? (
    <Button
      label={myStamp ? t('occupations.addMine') : t('occupations.addStamp')}
      variant={rows.length === 0 ? 'dark' : 'secondary'}
      onPress={() => {
        if (myStamp) return router.push(`/journey/${myStamp.id}/edit`);
        const stamp = useNewStamp.getState();
        stamp.reset();
        stamp.set({ kind: 'visa', visaSubclass: subclass });
        router.push('/new-stamp/kind');
      }}
    />
  ) : null;

  let content;
  if (query.isPending) content = <ActivityIndicator color={colors.navy} />;
  else if (query.isError || !query.data) {
    content = (
      <Card>
        <Text variant="body" color="muted">
          {t('common.error')}
        </Text>
      </Card>
    );
  } else if (rows.length === 0) {
    content = (
      <Card>
        <Text variant="heading">{t('occupations.emptyTitle')}</Text>
        <Text variant="body">{t('occupations.emptyBody', { subclass })}</Text>
        {addMine ? (
          <>
            <Text variant="body" color="muted">
              {t('occupations.emptyHelp')}
            </Text>
            {addMine}
          </>
        ) : null}
      </Card>
    );
  } else {
    content = (
      <>
        <View style={styles.chips} accessibilityRole="radiogroup">
          <Chip
            label={t('occupations.sortShared')}
            selected={sort === 'shared'}
            onPress={() => setSort('shared')}
          />
          <Chip
            label={t('occupations.sortAz')}
            selected={sort === 'az'}
            onPress={() => setSort('az')}
          />
        </View>
        <Card flush>
          <View style={[styles.row, styles.headRow]}>
            <Text variant="label" color="muted" style={styles.name}>
              {t('occupations.colOccupation')}
            </Text>
            <Text variant="label" color="muted" style={styles.num}>
              {t('occupations.colShared')}
            </Text>
            <Text variant="label" color="muted" style={styles.wait}>
              {t('occupations.colWait')}
            </Text>
          </View>
          {rows.map((r) => {
            const yours = r.code === mine;
            const wait = r.wait_days
              ? t('occupations.months', { months: toMonths(r.wait_days.median) })
              : t('occupations.noWait');
            return (
              <View key={r.code}>
                <Divider />
                <Pressable
                  onPress={() => setOpen(r)}
                  accessibilityRole="button"
                  accessibilityLabel={t('occupations.rowA11y', {
                    title: r.title,
                    count: r.people,
                    wait: r.wait_days ? wait : t('occupations.noWaitA11y'),
                    yours: yours ? t('occupations.yoursA11y') : '',
                  })}
                  style={({ pressed }) => [
                    styles.row,
                    yours && styles.yours,
                    pressed && styles.pressed,
                  ]}
                >
                  <View style={styles.name}>
                    <Text variant="body" numberOfLines={2}>
                      {r.title}
                    </Text>
                    <Text variant="meta" color={yours ? 'navy' : 'muted'}>
                      {yours
                        ? t('occupations.codeYours', { code: r.code })
                        : t('occupations.code', { code: r.code })}
                    </Text>
                  </View>
                  <Text variant="body" style={styles.num}>
                    {r.people}
                  </Text>
                  <Text variant="body" style={styles.wait}>
                    {wait}
                  </Text>
                </Pressable>
              </View>
            );
          })}
        </Card>
        <Text variant="meta" color="muted">
          {t('occupations.listNote')}
        </Text>
        {addMine}
      </>
    );
  }

  return (
    <View style={styles.group}>
      <View style={styles.head}>
        <Text variant="label" color="rust" accessibilityRole="header">
          {t('occupations.title')}
        </Text>
        <Text variant="meta" color="muted">
          {t('occupations.window')}
        </Text>
      </View>
      {content}
      <Notice
        tone="sky"
        eyebrow={t('visaStats.notOfficialEyebrow')}
        body={t('occupations.notice')}
      />
      <Card flush>
        <ListRow
          icon="external"
          title={t('occupations.official')}
          accessibilityLabel={t('occupations.officialA11y')}
          onPress={() => void WebBrowser.openBrowserAsync(OFFICIAL_OCCUPATION_LISTS_URL)}
        />
      </Card>
      <OccupationDetail
        subclass={subclass}
        row={open}
        all={query.data?.all ?? null}
        wide={wide}
        onClose={() => setOpen(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: space[3] },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  chips: { flexDirection: 'row', gap: space[2] },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    paddingHorizontal: space[4],
    paddingVertical: space[3],
    minHeight: 56,
  },
  headRow: { minHeight: 0, paddingVertical: space[2] },
  yours: { backgroundColor: colors.sunshine },
  pressed: { opacity: 0.85 },
  name: { flex: 1, gap: 2 },
  num: { width: 56, textAlign: 'right' },
  wait: { width: 76, textAlign: 'right' },
});
