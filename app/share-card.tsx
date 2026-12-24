import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';

import {
  Button,
  Card,
  Divider,
  Header,
  Icon,
  Notice,
  Screen,
  SegmentedControl,
  SwitchRow,
  Text,
} from '@/components/ds';
import { useMilestone, useMilestones } from '@/features/journey/api';
import { GrantedCard, JourneyCard, cardHeight } from '@/features/journey/components/ShareCards';
import { canHaveOccupation, splitJourney, type Milestone } from '@/features/journey/rules';
import {
  CARD_PIXELS,
  cardStampLayout,
  firstName,
  grantedCardFacts,
  type CardFormat,
} from '@/features/journey/shareCard';
import { useMyProfile } from '@/features/profile/api';
import { findCountry } from '@/features/profile/places';
import { useOccupationList } from '@/features/visa-stats/api';
import { shareImage, type CardView, type ShareImageResult } from '@/lib/shareImage';
import { getArrivUrl } from '@/lib/shareLinks';
import { colors, radius, space } from '@/theme/tokens';

const close = () => (router.canGoBack() ? router.back() : router.replace('/home'));

/** Preview widths on screen; the saved image is always full size (CARD_PIXELS). */
const PREVIEW = { story: 252, square: 320 } as const;

/**
 * Share an image outside Arriv: your journey (no params) or one granted visa
 * (`stamp`). Made on the phone from what's on screen; only what's shown leaves it.
 */
export default function ShareCardScreen() {
  const { stamp } = useLocalSearchParams<{ stamp?: string }>();
  return stamp ? <ShareStamp id={stamp} /> : <ShareJourney />;
}

function Layout({ title, children }: { title: string; children: React.ReactNode }) {
  const { t } = useTranslation();
  return (
    <Screen scroll edges={['top', 'bottom']}>
      <View style={styles.stack}>
        <Header onBack={close} backLabel={t('common.back')} title={title} />
        {children}
      </View>
    </Screen>
  );
}

function ShareJourney() {
  const { t } = useTranslation();
  const profile = useMyProfile();
  const milestones = useMilestones();
  const [format, setFormat] = useState<CardFormat>('story');
  const [showCity, setShowCity] = useState(true);
  const view = useRef<CardView>(null);

  if (profile.isPending || milestones.isPending)
    return <Loading title={t('shareCard.journeyTitle')} />;
  if (!profile.data || !milestones.data) return <Failed title={t('shareCard.journeyTitle')} />;

  const done = splitJourney(milestones.data).done;
  const layout = cardStampLayout(done, format);
  const name = firstName(profile.data.display_name);
  const city = showCity ? profile.data.city : null;
  const count = t('shareCard.stampCount', { count: layout.total });

  return (
    <Layout title={t('shareCard.journeyTitle')}>
      <SegmentedControl
        accessibilityLabel={t('shareCard.size')}
        options={[
          { value: 'story', label: t('shareCard.story') },
          { value: 'square', label: t('shareCard.square') },
        ]}
        value={format}
        onChange={setFormat}
      />
      <Preview format={format} view={view}>
        <JourneyCard
          format={format}
          width={PREVIEW[format]}
          title={name ? t('shareCard.journeyOf', { name }) : t('shareCard.myJourney')}
          subtitle={city ? `${city} · ${count}` : count}
          layout={layout}
        />
      </Preview>
      {profile.data.city ? (
        <Card flush>
          <SwitchRow label={t('shareCard.showCity')} value={showCity} onValueChange={setShowCity} />
        </Card>
      ) : null}
      <ShareFooter
        view={view}
        format={format}
        note={t('shareCard.journeyNote')}
        caption={t('shareCard.journeyCaption', { url: getArrivUrl() })}
        fileName="arriv-journey"
        disabled={layout.total === 0}
      />
    </Layout>
  );
}

function ShareStamp({ id }: { id: string }) {
  const { t } = useTranslation();
  const milestone = useMilestone(id);
  const profile = useMyProfile();
  if (milestone.isPending || profile.isPending)
    return <Loading title={t('shareCard.stampTitle')} />;
  const facts = milestone.data ? grantedCardFacts(milestone.data) : null;
  if (!milestone.data || !profile.data || !facts)
    return <Failed title={t('shareCard.stampTitle')} />;
  return (
    <GrantedShare
      milestone={milestone.data}
      facts={facts}
      displayName={profile.data.display_name}
      country={profile.data.origin_country}
    />
  );
}

function GrantedShare({
  milestone: m,
  facts,
  displayName,
  country,
}: {
  milestone: Milestone;
  facts: NonNullable<ReturnType<typeof grantedCardFacts>>;
  displayName: string;
  country: string | null;
}) {
  const { t } = useTranslation();
  const view = useRef<CardView>(null);
  // Private by default: each detail goes on the card only when turned on.
  const [showName, setShowName] = useState(false);
  const [showFrom, setShowFrom] = useState(false);
  const [showJob, setShowJob] = useState(false);
  const from = findCountry(country)?.alpha3 ?? null;
  const jobCode = canHaveOccupation(m.visa_subclass) ? m.occupation_code : null;
  const occupations = useOccupationList(!!jobCode);
  const job = jobCode ? (occupations.data?.find((o) => o.code === jobCode)?.title ?? null) : null;
  const name = firstName(displayName);

  const rows = [
    name && { key: 'name', label: t('shareCard.showName'), value: showName, set: setShowName },
    from && { key: 'from', label: t('shareCard.showFrom'), value: showFrom, set: setShowFrom },
    job && { key: 'job', label: t('shareCard.showJob'), value: showJob, set: setShowJob },
  ].filter((r) => !!r);

  const url = getArrivUrl(facts.subclass);
  const caption =
    facts.days != null
      ? t('shareCard.grantedCaption', { subclass: facts.subclass, count: facts.days, url })
      : t('shareCard.grantedCaptionNoWait', { subclass: facts.subclass, url });

  return (
    <Layout title={t('shareCard.stampTitle')}>
      <Preview format="story" view={view}>
        <GrantedCard
          width={PREVIEW.story}
          facts={facts}
          name={showName && name ? name : null}
          from={showFrom ? from : null}
          occupation={showJob ? job : null}
        />
      </Preview>
      {rows.length > 0 && (
        <Card flush>
          {rows.map((r, i) => (
            <View key={r.key}>
              {i > 0 && <Divider />}
              <SwitchRow label={r.label} value={r.value} onValueChange={r.set} />
            </View>
          ))}
        </Card>
      )}
      <ShareFooter
        view={view}
        format="story"
        note={t('shareCard.stampNote')}
        caption={caption}
        fileName={`arriv-${facts.subclass}-granted`}
      />
    </Layout>
  );
}

/** The card as it will be saved, scaled down, inside the view that gets captured. */
function Preview({
  format,
  view,
  children,
}: {
  format: CardFormat;
  view: React.RefObject<CardView | null>;
  children: React.ReactNode;
}) {
  const width = PREVIEW[format];
  return (
    <View style={styles.preview}>
      {/* Rounded on screen only: the captured view inside has square corners. */}
      <View style={styles.frame}>
        <View ref={view} collapsable={false} style={{ width, height: cardHeight(format, width) }}>
          {children}
        </View>
      </View>
    </View>
  );
}

function ShareFooter({
  view,
  format,
  note,
  caption,
  fileName,
  disabled,
}: {
  view: React.RefObject<CardView | null>;
  format: CardFormat;
  note: string;
  caption: string;
  fileName: string;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ShareImageResult | null>(null);

  const share = async () => {
    setBusy(true);
    setResult(null);
    setResult(
      await shareImage({
        view,
        size: CARD_PIXELS[format],
        caption,
        fileName,
        title: t('shareCard.shareTitle'),
      }),
    );
    setBusy(false);
  };

  return (
    <>
      <View style={styles.note}>
        <Icon name="lock" size={18} color="teal" />
        <Text variant="meta" color="muted" style={styles.flex}>
          {note}
        </Text>
      </View>
      {result === 'shared' || result === 'saved' ? (
        <Notice
          eyebrow={t('shareCard.copiedEyebrow')}
          body={result === 'saved' ? t('shareCard.savedBody') : t('shareCard.copiedBody')}
          tone="sky"
        />
      ) : result === 'failed' ? (
        <Text variant="meta" color="rust" accessibilityLiveRegion="polite">
          {t('shareCard.failed')}
        </Text>
      ) : null}
      <Button
        label={Platform.OS === 'web' ? t('shareCard.shareWeb') : t('shareCard.share')}
        icon="share"
        fullWidth
        loading={busy}
        disabled={disabled}
        onPress={() => void share()}
      />
    </>
  );
}

function Loading({ title }: { title: string }) {
  return (
    <Layout title={title}>
      <ActivityIndicator color={colors.navy} />
    </Layout>
  );
}

function Failed({ title }: { title: string }) {
  const { t } = useTranslation();
  return (
    <Layout title={title}>
      <Card>
        <Text variant="body">{t('shareCard.unavailable')}</Text>
      </Card>
    </Layout>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space[4] },
  flex: { flex: 1 },
  preview: { alignItems: 'center' },
  frame: { borderRadius: radius.ticket, overflow: 'hidden' },
  note: { flexDirection: 'row', gap: space[2], alignItems: 'flex-start' },
});
