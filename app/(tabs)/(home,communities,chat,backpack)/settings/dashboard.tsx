import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import {
  Button,
  Card,
  DayBars,
  Divider,
  Header,
  ListRow,
  Screen,
  Text,
  useIsWide,
} from '@/components/ds';
import { useDashboard, type Dashboard } from '@/features/dashboard/api';
import { dayLabel } from '@/features/dashboard/format';
import { findCountry } from '@/features/profile/places';
import { useIsAdmin } from '@/features/safety/api';
import { colors, fonts, space } from '@/theme/tokens';

/** Owner dashboard: how many people join and use Arriv. Totals only, admins only. */
export default function DashboardScreen() {
  const { t } = useTranslation();
  const isAdmin = useIsAdmin();
  const wide = useIsWide();
  const dashboard = useDashboard();
  const d = dashboard.data;

  return (
    <Screen scroll maxWidth={wide ? 1120 : undefined}>
      <View style={styles.stack}>
        <Header
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/settings'))}
          backLabel={t('common.back')}
          eyebrow={t('dashboard.eyebrow')}
          title={t('dashboard.title')}
        />
        {!isAdmin ? (
          <Text variant="body" color="muted">
            {t('common.notFound')}
          </Text>
        ) : d ? (
          <>
            <View style={wide && styles.columns}>
              <View style={[styles.stack, wide && styles.flex]}>
                <Joining d={d} />
                <Places d={d} />
              </View>
              <View style={[styles.stack, wide ? styles.flex : styles.below]}>
                <Using d={d} />
                <Activity d={d} />
              </View>
            </View>
            <Text variant="meta" color="muted">
              {t('dashboard.updated', {
                time: new Date(dashboard.dataUpdatedAt).toLocaleTimeString([], {
                  hour: 'numeric',
                  minute: '2-digit',
                }),
              })}
            </Text>
          </>
        ) : dashboard.isError ? (
          <>
            <Text variant="body" color="rust">
              {t('common.error')}
            </Text>
            <Button label={t('common.retry')} onPress={() => void dashboard.refetch()} />
          </>
        ) : (
          <ActivityIndicator color={colors.navy} />
        )}
      </View>
    </Screen>
  );
}

function Joining({ d }: { d: Dashboard }) {
  const { t } = useTranslation();
  const m = d.members;
  return (
    <Section title={t('dashboard.joining')}>
      <Card>
        <Stats
          items={[
            [t('dashboard.total'), m.total],
            [t('dashboard.today'), m.today],
            [t('dashboard.week'), m.week],
            [t('dashboard.month'), m.month],
          ]}
        />
      </Card>
      <Card>
        <Text variant="heading">{t('dashboard.signups')}</Text>
        <DayBars
          days={d.signups.map((s) => ({ key: s.day, label: dayLabel(s.day), count: s.count }))}
          accessibilityLabel={t('dashboard.signupsA11y', {
            total: d.signups.reduce((sum, s) => sum + s.count, 0),
          })}
          captionFor={(day) => t('dashboard.signupsOn', { count: day.count ?? 0, day: day.label })}
        />
      </Card>
      <Rows
        rows={[
          [t('dashboard.onboarded'), m.onboarded],
          [t('dashboard.notOnboarded'), m.total - m.onboarded],
        ]}
      />
      <Rows
        title={t('dashboard.methods')}
        rows={[
          [t('dashboard.email'), m.email],
          [t('dashboard.google'), m.google],
          [t('dashboard.apple'), m.apple],
        ]}
      />
    </Section>
  );
}

function Using({ d }: { d: Dashboard }) {
  const { t } = useTranslation();
  const recorded = d.daily_active.filter((x) => x.count !== null);
  return (
    <Section title={t('dashboard.using')}>
      <Card>
        <Stats
          items={[
            [t('dashboard.lastDay'), d.active.day],
            [t('dashboard.week'), d.active.week],
            [t('dashboard.month'), d.active.month],
          ]}
        />
        <Text variant="meta" color="muted">
          {t('dashboard.activeNote')}
        </Text>
      </Card>
      <Card>
        <Text variant="heading">{t('dashboard.dailyActive')}</Text>
        {recorded.length < 2 ? (
          <Text variant="meta" color="muted">
            {t('dashboard.dailyActiveSoon')}
          </Text>
        ) : (
          <DayBars
            days={d.daily_active.map((x) => ({
              key: x.day,
              label: dayLabel(x.day),
              count: x.count,
            }))}
            accessibilityLabel={t('dashboard.dailyActiveA11y', {
              count: d.daily_active.at(-1)?.count ?? 0,
            })}
            captionFor={(day) =>
              day.count === null
                ? t('dashboard.noFigure', { day: day.label })
                : t('dashboard.activeOn', { count: day.count, day: day.label })
            }
          />
        )}
      </Card>
      <Rows
        title={t('dashboard.push')}
        rows={[
          [t('dashboard.ios'), d.push.ios],
          [t('dashboard.android'), d.push.android],
        ]}
      />
    </Section>
  );
}

function Activity({ d }: { d: Dashboard }) {
  const { t } = useTranslation();
  const a = d.activity;
  return (
    <Section title={t('dashboard.activity')}>
      <Compare
        rows={[
          [t('dashboard.posts'), a.posts],
          [t('dashboard.comments'), a.comments],
          [t('dashboard.newCrews'), a.crews],
          [t('dashboard.messages'), a.messages],
        ]}
      />
      <Rows
        title={t('dashboard.topCrews')}
        note={t('dashboard.topCrewsNote')}
        rows={d.top_crews.map((c) => [c.name, c.count])}
      />
      <Card flush>
        <ListRow
          icon="settings"
          title={t('admin.reports')}
          meta={t('admin.reportsMeta', { count: d.open_reports })}
          onPress={() => router.push('/settings/reports')}
        />
      </Card>
    </Section>
  );
}

function Places({ d }: { d: Dashboard }) {
  const { t } = useTranslation();
  return (
    <Section title={t('dashboard.places')}>
      <Rows
        title={t('dashboard.countries')}
        rows={d.top_countries.map((c) => [findCountry(c.label)?.name ?? c.label, c.count])}
      />
      <Rows title={t('dashboard.cities')} rows={d.top_cities.map((c) => [c.label, c.count])} />
    </Section>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text variant="label" color="rust" accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

/** Headline numbers, two or more per line. */
function Stats({ items }: { items: [label: string, value: number][] }) {
  return (
    <View style={styles.stats}>
      {items.map(([label, value]) => (
        <View
          key={label}
          style={[styles.stat, items.length === 4 && styles.half]}
          accessible
          accessibilityLabel={`${label}: ${value}`}
        >
          <Text style={styles.number}>{value.toLocaleString()}</Text>
          <Text variant="meta" color="muted">
            {label}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** This week next to the week before, with a heading over each column. */
function Compare({ rows }: { rows: [label: string, trend: { week: number; previous: number }][] }) {
  const { t } = useTranslation();
  const now = t('dashboard.week');
  const before = t('dashboard.weekBefore');
  return (
    <Card>
      <View style={styles.row} aria-hidden>
        <View style={styles.flex} />
        <Text variant="meta" color="muted" style={styles.column}>
          {before}
        </Text>
        <Text variant="meta" style={styles.column}>
          {now}
        </Text>
      </View>
      {rows.map(([label, trend]) => (
        <View key={label} style={styles.rowWrap}>
          <Divider />
          <View
            style={styles.row}
            accessible
            accessibilityLabel={`${label}. ${now}: ${trend.week}. ${before}: ${trend.previous}.`}
          >
            <Text variant="body" style={styles.flex} numberOfLines={1}>
              {label}
            </Text>
            <Text variant="body" color="muted" style={styles.column}>
              {trend.previous.toLocaleString()}
            </Text>
            <Text style={[styles.value, styles.column]}>{trend.week.toLocaleString()}</Text>
          </View>
        </View>
      ))}
    </Card>
  );
}

/** A small table: name on the left, number on the right. */
function Rows({
  title,
  note,
  rows,
}: {
  title?: string;
  note?: string;
  rows: [label: string, value: number][];
}) {
  const { t } = useTranslation();
  return (
    <Card>
      {title ? <Text variant="heading">{title}</Text> : null}
      {rows.length === 0 ? (
        <Text variant="meta" color="muted">
          {t('dashboard.empty')}
        </Text>
      ) : (
        rows.map(([label, value], i) => (
          <View key={label} style={styles.rowWrap}>
            {i > 0 ? <Divider /> : null}
            <View style={styles.row} accessible accessibilityLabel={`${label}: ${value}`}>
              <Text variant="body" style={styles.flex} numberOfLines={1}>
                {label}
              </Text>
              <Text style={styles.value}>{value.toLocaleString()}</Text>
            </View>
          </View>
        ))
      )}
      {note && rows.length > 0 ? (
        <Text variant="meta" color="muted">
          {note}
        </Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space[5] },
  below: { marginTop: space[5] },
  columns: { flexDirection: 'row', gap: space[6], alignItems: 'flex-start' },
  flex: { flex: 1 },
  section: { gap: space[3] },
  stats: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space[4] },
  stat: { minWidth: '33%', flexGrow: 1, flexBasis: 0 },
  half: { minWidth: '50%' },
  number: { fontFamily: fonts.sans900, fontSize: 32, lineHeight: 38 },
  rowWrap: { gap: space[3] },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  column: { width: 80, textAlign: 'right' },
  value: {
    fontFamily: fonts.sans800,
    fontSize: 16,
    lineHeight: 22,
    minWidth: 32,
    textAlign: 'right',
  },
});
