import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import {
  Button,
  Card,
  Header,
  Icon,
  ListRow,
  Notice,
  Screen,
  Text,
  useIsWide,
} from '@/components/ds';
import { useMilestones } from '@/features/journey/api';
import { useNewStamp } from '@/features/journey/newStampStore';
import type { Milestone } from '@/features/journey/rules';
import { useMyProfile } from '@/features/profile/api';
import { useVisaStats } from '@/features/visa-stats/api';
import { ByOccupation } from '@/features/visa-stats/components/ByOccupation';
import { MonthBars } from '@/features/visa-stats/components/MonthBars';
import { NotEnough } from '@/features/visa-stats/components/NotEnough';
import { SubclassPicker } from '@/features/visa-stats/components/SubclassPicker';
import { TrendChart } from '@/features/visa-stats/components/TrendChart';
import { UpdatesList } from '@/features/visa-stats/components/UpdatesList';
import { WaitChart } from '@/features/visa-stats/components/WaitChart';
import { WeeklyGrants } from '@/features/visa-stats/components/WeeklyGrants';
import { YouCard } from '@/features/visa-stats/components/YouCard';
import { isSkilledSubclass } from '@/features/visa-stats/occupations';
import {
  cleanSubclass,
  isEmptyStats,
  myWait,
  OFFICIAL_PROCESSING_TIMES_URL,
  toMonths,
  type MyWait,
  type VisaStats,
} from '@/features/visa-stats/stats';
import { colors, fonts, radius, space } from '@/theme/tokens';

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/home'));

/**
 * Visa stats: member-reported waiting times for one subclass, from visa stamps their
 * owners chose to count. Phone: one column. Desktop: charts on the left; my card,
 * journey updates and the official link on the right.
 */
export default function VisaStatsScreen() {
  const { t } = useTranslation();
  const wide = useIsWide();
  const params = useLocalSearchParams<{ subclass?: string }>();
  const profile = useMyProfile();
  const milestones = useMilestones();
  const [chosen, setChosen] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);

  // My visas: my profile's, then my visa stamps', newest first.
  const stamps = (milestones.data ?? []).filter((m) => m.kind === 'visa');
  const mine = [
    ...new Set(
      [
        cleanSubclass(profile.data?.visa?.visa_subclass),
        ...stamps.map((m) => cleanSubclass(m.visa_subclass)),
      ].filter((s): s is string => !!s),
    ),
  ];
  // Start from the link's subclass, else my first visa.
  const subclass = chosen ?? cleanSubclass(params.subclass) ?? mine[0] ?? null;
  const me = subclass ? myWait(milestones.data ?? [], subclass) : null;
  const myStamp = subclass ? stamps.find((m) => m.visa_subclass === subclass) : undefined;
  // The stamp my dates come from, for its occupation on my card.
  const meStamp = me ? stamps.find((m) => m.id === me.stampId) : undefined;

  const picker = (
    <Pressable
      onPress={() => setPicking(true)}
      style={styles.pill}
      accessibilityRole="button"
      accessibilityLabel={
        subclass ? t('visaStats.changeA11y', { subclass }) : t('visaStats.pickSubclassButton')
      }
    >
      <Text variant="body" style={styles.pillText}>
        {subclass ? t('visaStats.subclassTitle', { subclass }) : t('visaStats.pickSubclassButton')}
      </Text>
      <Icon name="chevronDown" size={18} />
    </Pressable>
  );

  const header = (
    <View style={styles.group}>
      <Header
        onBack={goBack}
        backLabel={t('common.back')}
        eyebrow={t('visaStats.eyebrow')}
        title={t('visaStats.title')}
        right={picker}
      />
      <Notice
        tone="sky"
        eyebrow={t('visaStats.notOfficialEyebrow')}
        body={t('visaStats.notOfficial')}
      />
    </View>
  );

  const shareCard =
    subclass && !me ? (
      <View style={styles.share}>
        <Text variant="label">{t('visaStats.shareEyebrow', { subclass })}</Text>
        <Text variant="heading">{t('visaStats.shareYours')}</Text>
        <Text variant="body">{t('visaStats.shareYoursHint')}</Text>
        <Button
          label={myStamp ? t('visaStats.shareStamp') : t('visaStats.addDates')}
          variant="dark"
          onPress={() => {
            if (myStamp) return router.push(`/journey/${myStamp.id}`);
            const stamp = useNewStamp.getState();
            stamp.reset();
            stamp.set({ kind: 'visa', visaSubclass: subclass });
            router.push('/new-stamp/kind');
          }}
        />
      </View>
    ) : null;

  const official = (
    <Card flush>
      <ListRow
        icon="external"
        title={t('visaStats.official')}
        accessibilityLabel={t('visaStats.officialA11y')}
        onPress={() => void WebBrowser.openBrowserAsync(OFFICIAL_PROCESSING_TIMES_URL)}
      />
    </Card>
  );

  const updates = subclass ? <JourneyUpdates subclass={subclass} /> : null;
  // Skilled and employer visas only: students and graduates never see it.
  const byOccupation =
    subclass && isSkilledSubclass(subclass) ? (
      <ByOccupation subclass={subclass} myStamp={myStamp} wide={wide} />
    ) : null;
  const pickerSheet = (
    <SubclassPicker
      visible={picking}
      selected={subclass}
      mine={mine}
      onPick={(s) => {
        setChosen(s);
        setPicking(false);
      }}
      onClose={() => setPicking(false)}
    />
  );

  const body = subclass ? (
    <StatsSection
      subclass={subclass}
      me={me}
      meStamp={meStamp}
      wide={wide}
      // On phones my card (or the share card) sits under the tiles; on desktop, on the right.
      aside={wide ? null : shareCard}
    />
  ) : (
    <Card>
      <Text variant="body" color="muted">
        {t('visaStats.pickSubclass')}
      </Text>
      <Button
        label={t('visaStats.pickSubclassButton')}
        variant="secondary"
        onPress={() => setPicking(true)}
      />
    </Card>
  );

  if (wide) {
    return (
      <Screen scroll maxWidth={1040}>
        <View style={styles.stack}>
          {header}
          <View style={styles.columns}>
            <View style={[styles.flex, styles.stack]}>
              {body}
              {byOccupation}
            </View>
            <View style={[styles.side, styles.stack]}>
              {subclass && me ? <MyCard subclass={subclass} me={me} stamp={meStamp} /> : shareCard}
              {updates}
              {official}
            </View>
          </View>
        </View>
        {pickerSheet}
      </Screen>
    );
  }

  return (
    <Screen scroll>
      <View style={styles.stack}>
        {header}
        {body}
        {byOccupation}
        {updates}
        {official}
      </View>
      {pickerSheet}
    </Screen>
  );
}

/** My card, comparing with the typical wait once there is one. */
function MyCard({ subclass, me, stamp }: { subclass: string; me: MyWait; stamp?: Milestone }) {
  const query = useVisaStats(subclass);
  return (
    <YouCard me={me} subclass={subclass} medianDays={query.data?.wait_days?.median} stamp={stamp} />
  );
}

function StatsSection({
  subclass,
  me,
  meStamp,
  wide,
  aside,
}: {
  subclass: string;
  me: MyWait | null;
  meStamp?: Milestone;
  wide: boolean;
  aside: ReactNode;
}) {
  const { t } = useTranslation();
  const query = useVisaStats(subclass);

  if (query.isPending) return <ActivityIndicator color={colors.navy} />;
  if (query.isError || !query.data) {
    return (
      <Card>
        <Text variant="body" color="muted">
          {t('common.error')}
        </Text>
      </Card>
    );
  }
  const s = query.data;
  const mineCard = !wide && me ? <YouCard me={me} subclass={subclass} stamp={meStamp} /> : aside;
  if (isEmptyStats(s)) {
    return (
      <View style={styles.stack}>
        {mineCard}
        <NotEnough subclass={subclass} />
      </View>
    );
  }
  return (
    <StatsBody
      stats={s}
      me={me}
      wide={wide}
      mineCard={
        !wide && me ? (
          <YouCard me={me} subclass={subclass} medianDays={s.wait_days?.median} stamp={meStamp} />
        ) : (
          aside
        )
      }
    />
  );
}

function StatsBody({
  stats: s,
  me,
  wide,
  mineCard,
}: {
  stats: VisaStats;
  me: MyWait | null;
  wide: boolean;
  mineCard: ReactNode;
}) {
  const { t } = useTranslation();
  const w = s.wait_days;
  const wait = s.wait_months ? (
    <Section title={t('visaStats.waitTitle')} hint={t('visaStats.waitUnit')}>
      <Card>
        <WaitChart
          bins={s.wait_months}
          me={me ? { months: toMonths(me.days), granted: me.granted } : null}
          accessibilityLabel={t('visaStats.waitA11y', {
            counts: s.wait_months.join(', '),
          })}
        />
      </Card>
    </Section>
  ) : null;
  const trend = s.median_by_month ? (
    <Section title={t('visaStats.trendTitle')}>
      <Card>
        <TrendChart
          points={s.median_by_month}
          accessibilityLabel={t('visaStats.trendA11y', {
            values: s.median_by_month
              .filter((p) => p.median_days != null)
              .map((p) => `${p.month}: ${toMonths(p.median_days ?? 0)}`)
              .join(', '),
          })}
        />
      </Card>
    </Section>
  ) : null;

  return (
    <View style={styles.stack}>
      <View style={styles.group}>
        <View style={styles.tiles}>
          <Tile value={s.waiting} label={t('visaStats.waitingNow')} />
          <Tile
            value={w ? toMonths(w.median) : null}
            label={t('visaStats.typicalWait')}
            highlight
          />
          <Tile value={s.granted_30d} label={t('visaStats.granted30d')} />
        </View>
        {w ? (
          <Text variant="meta" color="muted" align={wide ? 'left' : 'center'}>
            {t('visaStats.summary', {
              count: w.people,
              p25: toMonths(w.p25),
              p75: toMonths(w.p75),
            })}
          </Text>
        ) : null}
      </View>

      {mineCard}

      {s.by_month.length > 0 ? (
        <Section title={t('visaStats.byMonthTitle')}>
          <Card>
            <MonthBars months={s.by_month} mine={me?.lodgedMonth} wide={wide} />
            <Text variant="meta" color="muted">
              {wide ? t('visaStats.byMonthNoteWide') : t('visaStats.byMonthNote')}
            </Text>
          </Card>
        </Section>
      ) : null}

      {wide ? (
        <View style={styles.pair}>
          <View style={styles.flex}>{wait}</View>
          <View style={styles.flex}>{trend}</View>
        </View>
      ) : (
        <>
          {wait}
          {trend}
        </>
      )}

      {s.weekly_grants ? (
        <Section title={t('visaStats.weekly')} hint={t('visaStats.weeklyHint')}>
          <Card>
            <WeeklyGrants
              weeks={s.weekly_grants}
              accessibilityLabel={t('visaStats.weeklyA11y', { counts: s.weekly_grants.join(', ') })}
            />
          </Card>
        </Section>
      ) : null}
    </View>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      <View style={styles.sectionHead}>
        <Text variant="label" color="rust" accessibilityRole="header">
          {title}
        </Text>
        {hint ? (
          <Text variant="meta" color="muted">
            {hint}
          </Text>
        ) : null}
      </View>
      {children}
    </View>
  );
}

/** One figure. Null means fewer than 5 people, so it isn't shown. */
function Tile({
  value,
  label,
  highlight = false,
}: {
  value: number | null;
  label: string;
  highlight?: boolean;
}) {
  const { t } = useTranslation();
  const shown = value == null ? t('visaStats.fewer') : String(value);
  const spoken = value == null ? t('visaStats.fewerA11y') : String(value);
  return (
    <View
      style={[styles.tile, highlight && styles.tileHighlight]}
      accessible
      accessibilityLabel={`${spoken} ${label}`}
    >
      <Text variant="title" numberOfLines={1} adjustsFontSizeToFit>
        {shown}
      </Text>
      <Text variant="meta" color={highlight ? 'navy' : 'muted'} numberOfLines={2}>
        {label}
      </Text>
    </View>
  );
}

/** Journey updates sharing a visa stamp of this subclass. */
function JourneyUpdates({ subclass }: { subclass: string }) {
  const { t } = useTranslation();
  return (
    <Section title={t('visaStats.updates')}>
      <UpdatesList subclass={subclass} emptyText={t('visaStats.updatesEmpty')} />
    </Section>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space[5] },
  group: { gap: space[3] },
  flex: { flex: 1 },
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: space[6] },
  side: { width: 380 },
  pair: { flexDirection: 'row', alignItems: 'flex-start', gap: space[4] },
  pill: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[1],
    paddingHorizontal: space[4],
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.navy,
    backgroundColor: colors.sky,
  },
  pillText: { fontFamily: fonts.sans900 },
  tiles: { flexDirection: 'row', gap: space[3] },
  tile: {
    flex: 1,
    gap: space[1],
    backgroundColor: colors.card,
    borderRadius: radius.ticket,
    padding: space[3],
    minHeight: 88,
  },
  tileHighlight: { backgroundColor: colors.tangerine },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  share: {
    backgroundColor: colors.sunshine,
    borderRadius: radius.card,
    padding: space[4],
    gap: space[3],
  },
});
