import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { PixelRatio, StyleSheet, View, type TextStyle } from 'react-native';
import Svg, { G, Path, Polygon, Rect } from 'react-native-svg';

import { DashedLine, Icon, Text, type TextProps } from '@/components/ds';
import type { CardFormat, CardStamp, CardStampLayout, GrantedCardFacts } from '../shareCard';
import { colors, fonts, radius, tilt } from '@/theme/tokens';

/**
 * The share cards, drawn in a 540-wide design space and scaled to `width`. Everything
 * on them is decided by the share screen; they never read data themselves. Text keeps
 * its size whatever the phone's text size, so the saved image always fits.
 */

/** Height for a width: 9:16 for a story, 1:1 for a square. */
export const cardHeight = (format: CardFormat, width: number) =>
  format === 'story' ? (width * 16) / 9 : width;

type Scale = (n: number) => number;
const scaler =
  (width: number): Scale =>
  (n) =>
    (n * width) / 540;

function CardText({ style, ...rest }: TextProps) {
  return <Text allowFontScaling={false} style={style} {...rest} />;
}

const mono = (u: Scale, size: number, color: keyof typeof colors): TextStyle => ({
  fontFamily: fonts.mono500,
  fontSize: u(size),
  lineHeight: u(size * 1.3),
  letterSpacing: u(1),
  textTransform: 'uppercase',
  color: colors[color],
});

/**
 * Nunito's tall letters rise above a line height under about 1.25, and phones cut text
 * off at its box (the web doesn't), so the line height never goes below that.
 */
const MIN_LINE = 1.25;

const sans = (
  u: Scale,
  size: number,
  face: keyof typeof fonts,
  lineHeight = MIN_LINE,
): TextStyle => ({
  fontFamily: fonts[face],
  fontSize: u(size),
  lineHeight: u(size * Math.max(lineHeight, MIN_LINE)),
});

/** The airmail stripe, drawn as slanted bars: red, card, blue, card. */
function Stripe({ width, height, u }: { width: number; height: number; u: Scale }) {
  const period = u(44);
  const bar = u(14);
  const bars = Array.from({ length: Math.ceil(width / period) + 2 }, (_, i) => i - 1);
  const slant = (x: number) =>
    `${x},${height} ${x + bar},${height} ${x + bar + height},0 ${x + height},0`;
  return (
    <Svg width={width} height={height} aria-hidden>
      <Rect x={0} y={0} width={width} height={height} fill={colors.card} />
      {bars.map((i) => (
        <G key={i}>
          <Polygon points={slant(i * period)} fill={colors.airmailRed} />
          <Polygon points={slant(i * period + u(22))} fill={colors.airmailBlue} />
        </G>
      ))}
    </Svg>
  );
}

/** A round double-ring stamp: the kind on top, the subclass or place code big. */
function Ring({
  stamp,
  size,
  index,
  u,
}: {
  stamp: CardStamp;
  size: number;
  index: number;
  u: Scale;
}) {
  const { t } = useTranslation();
  const ink = colors[stamp.ink];
  const kind = t(`journey.kinds.${stamp.kind}`);
  return (
    <View
      style={{
        width: u(size),
        height: u(size),
        borderRadius: u(size),
        borderWidth: u(size > 100 ? 3 : 2.5),
        borderColor: ink,
        padding: u(4),
        transform: [{ rotate: `${index % 2 ? -tilt.lg : tilt.lg}deg` }],
      }}
    >
      <View
        style={[styles.ringInner, { borderRadius: u(size), borderWidth: u(1.5), borderColor: ink }]}
      >
        <CardText
          style={mono(u, size > 100 ? 12 : size > 95 ? 10 : 9, stamp.ink)}
          numberOfLines={1}
        >
          {kind}
        </CardText>
        {stamp.code ? (
          <CardText style={[sans(u, size * 0.26, 'sans900', 1), { color: ink }]} numberOfLines={1}>
            {stamp.code}
          </CardText>
        ) : null}
      </View>
    </View>
  );
}

function MoreRing({ count, size, u }: { count: number; size: number; u: Scale }) {
  const { t } = useTranslation();
  return (
    <View
      style={[
        styles.centered,
        {
          width: u(size),
          height: u(size),
          borderRadius: u(size),
          borderWidth: u(2.5),
          borderStyle: 'dashed',
          borderColor: colors.perforation,
        },
      ]}
    >
      <CardText style={[sans(u, size * 0.27, 'sans900', 1), { color: colors.navy }]}>
        {t('shareCard.moreCount', { count })}
      </CardText>
      <CardText style={mono(u, 10, 'muted')}>{t('shareCard.more')}</CardText>
    </View>
  );
}

/** The orange stamp with a plane, Arriv's mark on the cards. */
function PlaneStamp({ u, w, h, turn }: { u: Scale; w: number; h: number; turn: 1 | -1 }) {
  return (
    <View
      style={{
        width: u(w),
        height: u(h),
        backgroundColor: colors.tangerine,
        borderRadius: u(4),
        borderWidth: u(3),
        borderStyle: 'dotted',
        borderColor: colors.navy,
        alignItems: 'center',
        justifyContent: 'center',
        transform: [{ rotate: `${tilt.md * turn}deg` }],
      }}
    >
      <Icon name="plane" size={u(w * 0.5)} />
    </View>
  );
}

export type JourneyCardProps = {
  format: CardFormat;
  width: number;
  /** "Maria's journey", or "My journey" without a name. */
  title: string;
  /** "Sydney · 6 stamps so far", or without the city. */
  subtitle: string;
  layout: CardStampLayout;
};

/** All your stamps, no dates: a passport page for Instagram or WhatsApp. */
export function JourneyCard({ format, width, title, subtitle, layout }: JourneyCardProps) {
  const { t } = useTranslation();
  const u = scaler(width);
  const story = format === 'story';
  const cols = layout.small ? 3 : 2;
  const ring = story ? (layout.small ? 110 : 132) : 92;
  const pad = story ? (layout.small ? 14 : 20) : 14;
  const gap = layout.small ? 8 : 12;
  const inner = 540 - (story ? 72 : 64) - pad * 2;
  const cell = (inner - gap * (cols - 1)) / cols;
  const cells: ReactNode[] = layout.stamps.map((s, i) => (
    <View key={s.id} style={[styles.cell, { width: u(cell), gap: u(8) }]}>
      <Ring stamp={s} size={ring} index={i} u={u} />
      <CardText
        style={[sans(u, story ? (layout.small ? 14 : 15) : 13, 'sans700', 1.25), styles.center]}
        numberOfLines={layout.small ? 1 : 2}
      >
        {s.title}
      </CardText>
    </View>
  ));
  if (layout.more > 0) {
    cells.push(
      <View key="more" style={[styles.cell, { width: u(cell), gap: u(8) }]}>
        <MoreRing count={layout.more} size={ring} u={u} />
        <CardText style={[sans(u, 14, 'sans700', 1.25), { color: colors.muted }]}>
          {t('shareCard.onArriv')}
        </CardText>
      </View>,
    );
  }

  const heading = (
    <View style={[!story && styles.flex, { gap: u(story ? 8 : 6) }]}>
      <CardText style={mono(u, story ? 13 : 12, 'sunshine')}>{t('shareCard.eyebrow')}</CardText>
      <CardText
        style={[sans(u, story ? 46 : 36, 'sans900', 1.05), { color: colors.onNavy }]}
        numberOfLines={2}
      >
        {title}
      </CardText>
      <CardText style={[sans(u, story ? 18 : 16, 'sans700'), { color: colors.onNavyMuted }]}>
        {subtitle}
      </CardText>
    </View>
  );

  return (
    <View
      style={{
        width,
        height: cardHeight(format, width),
        backgroundColor: colors.navy,
        paddingHorizontal: u(story ? 36 : 32),
        paddingTop: u(story ? 44 : 32),
        paddingBottom: u(story ? 36 : 32),
        gap: u(story ? 24 : 18),
      }}
    >
      {story ? (
        heading
      ) : (
        <View style={[styles.row, { gap: u(16) }]}>
          {heading}
          <PlaneStamp u={u} w={48} h={54} turn={1} />
        </View>
      )}
      <View
        style={[
          styles.page,
          {
            borderRadius: u(radius.card),
            padding: u(pad),
            paddingTop: u(story ? (layout.small ? 22 : 28) : 20),
            rowGap: u(story ? (layout.small ? 16 : 22) : 16),
            columnGap: u(gap),
            justifyContent: 'flex-start',
            alignContent: story ? 'flex-start' : 'center',
          },
        ]}
      >
        {cells}
      </View>
      {story ? (
        <View style={[styles.row, { gap: u(16), alignItems: 'center' }]}>
          <PlaneStamp u={u} w={58} h={66} turn={-1} />
          <View style={{ gap: u(2) }}>
            <CardText style={[sans(u, 24, 'sans900'), { color: colors.onNavy }]}>
              {t('shareCard.journeyFoot')}
            </CardText>
            <CardText style={mono(u, 14, 'tangerine')}>{t('shareCard.site')}</CardText>
          </View>
        </View>
      ) : (
        <View style={[styles.row, styles.spread, { gap: u(12), alignItems: 'baseline' }]}>
          <CardText style={[sans(u, 18, 'sans900'), { color: colors.onNavy }]}>
            {t('shareCard.journeyFoot')}
          </CardText>
          <CardText style={mono(u, 13, 'tangerine')}>{t('shareCard.site')}</CardText>
        </View>
      )}
    </View>
  );
}

export type GrantedCardProps = {
  width: number;
  facts: GrantedCardFacts;
  /** Each is shown only when the member turns it on. */
  name: string | null;
  /** 3-letter country code, e.g. BRA. */
  from: string | null;
  occupation: string | null;
};

/** The "visa granted" story card: the subclass postmark, the wait, lodged → granted. */
export function GrantedCard({ width, facts, name, from, occupation }: GrantedCardProps) {
  const { t } = useTranslation();
  const u = scaler(width);
  const height = cardHeight('story', width);
  const rust = colors.rust;
  // 16 lines fill the page; a 17th would peek out at its bottom edge.
  const lines = Array.from({ length: 16 }, (_, i) => i);
  // Whole screen pixels, so every line comes out the same thickness.
  const ruleHeight = Math.max(PixelRatio.roundToNearestPixel(u(1)), 1 / PixelRatio.get());

  return (
    <View style={{ width, height, backgroundColor: colors.navy, padding: u(24), gap: u(20) }}>
      <View
        style={[
          styles.flex,
          { backgroundColor: colors.card, borderRadius: u(radius.card), overflow: 'hidden' },
        ]}
      >
        <Stripe width={width - u(48)} height={u(14)} u={u} />
        {/* Ruled passport page. */}
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          {lines.map((i) => (
            <View
              key={i}
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: PixelRatio.roundToNearestPixel(u(14 + 47 + i * 48)),
                height: ruleHeight,
                backgroundColor: colors.rule,
              }}
            />
          ))}
        </View>
        <View
          style={[
            styles.flex,
            styles.spread,
            { paddingHorizontal: u(24), paddingTop: u(18), paddingBottom: u(28) },
          ]}
        >
          <View style={[styles.row, styles.spread]}>
            <CardText style={mono(u, 13, 'muted')}>
              {name ? t('shareCard.passportOf', { name }) : t('shareCard.myPassport')}
            </CardText>
            <CardText style={mono(u, 13, 'muted')}>{t('shareCard.visas')}</CardText>
          </View>

          <View style={{ height: u(380) }}>
            {from ? (
              <View
                style={[
                  styles.tag,
                  {
                    left: 0,
                    top: u(18),
                    width: u(84),
                    height: u(94),
                    backgroundColor: colors.sky,
                    borderRadius: u(6),
                    borderWidth: u(3),
                    transform: [{ rotate: `${-tilt.md}deg` }],
                  },
                ]}
              >
                <CardText style={mono(u, 11, 'navy')}>{t('shareCard.from')}</CardText>
                <CardText style={[sans(u, 28, 'sans900', 1), { color: colors.navy }]}>
                  {from}
                </CardText>
              </View>
            ) : null}

            {/* The postmark: SUBCLASS, the number, GRANTED, the month. */}
            <View
              style={[
                styles.centered,
                {
                  position: 'absolute',
                  left: u(82),
                  top: u(24),
                  width: u(296),
                  height: u(296),
                  borderRadius: u(296),
                  borderWidth: u(6),
                  borderColor: rust,
                  transform: [{ rotate: `${-tilt.lg * 0.7}deg` }],
                },
              ]}
            >
              <View
                style={[
                  styles.centered,
                  {
                    position: 'absolute',
                    top: u(8),
                    left: u(8),
                    right: u(8),
                    bottom: u(8),
                    borderRadius: u(296),
                    borderWidth: u(2.5),
                    borderColor: rust,
                  },
                ]}
              />
              <CardText style={[mono(u, 20, 'rust'), { letterSpacing: u(3) }]}>
                {t('shareCard.subclass')}
              </CardText>
              <CardText style={[sans(u, 92, 'sans900', 1.05), { color: rust }]}>
                {facts.subclass}
              </CardText>
              <CardText style={[sans(u, 34, 'sans900', 1), { color: rust }]}>
                {t('shareCard.grantedStamp')}
              </CardText>
              <CardText style={[mono(u, 18, 'rust'), { letterSpacing: u(3), marginTop: u(8) }]}>
                {facts.granted}
              </CardText>
            </View>

            <View
              style={[
                styles.tag,
                {
                  right: u(6),
                  top: u(22),
                  width: u(88),
                  height: u(100),
                  gap: u(4),
                  backgroundColor: colors.tangerine,
                  borderRadius: u(6),
                  borderWidth: u(3),
                  transform: [{ rotate: `${tilt.md}deg` }],
                },
              ]}
            >
              <Icon name="plane" size={u(34)} />
              <CardText style={[sans(u, 22, 'sans900', 1), { color: colors.navy }]}>
                {t('shareCard.australia')}
              </CardText>
            </View>

            {/* Cancellation waves beside the postmark. */}
            <View style={{ position: 'absolute', right: 0, top: u(180) }} pointerEvents="none">
              <Svg width={u(150)} height={u(80)} viewBox="0 0 150 80">
                <Path
                  d="M0 10 q12 -9 25 0 t25 0 t25 0 t25 0 t25 0 t25 0 M0 30 q12 -9 25 0 t25 0 t25 0 t25 0 t25 0 t25 0 M0 50 q12 -9 25 0 t25 0 t25 0 t25 0 t25 0 t25 0 M0 70 q12 -9 25 0 t25 0 t25 0 t25 0 t25 0 t25 0"
                  fill="none"
                  stroke={rust}
                  strokeWidth={4}
                  strokeLinecap="round"
                  opacity={0.8}
                />
              </Svg>
            </View>

            {occupation ? (
              <View
                style={{
                  position: 'absolute',
                  left: u(4),
                  top: u(300),
                  maxWidth: u(300),
                  backgroundColor: colors.card,
                  borderWidth: u(3),
                  borderColor: colors.teal,
                  borderRadius: u(8),
                  paddingVertical: u(6),
                  paddingHorizontal: u(14),
                  alignItems: 'center',
                  transform: [{ rotate: `${-tilt.md}deg` }],
                }}
              >
                <CardText style={mono(u, 11, 'teal')}>{t('shareCard.occupation')}</CardText>
                <CardText
                  style={[sans(u, 22, 'sans900', 1.1), styles.center, { color: colors.teal }]}
                  numberOfLines={2}
                >
                  {occupation}
                </CardText>
              </View>
            ) : null}
          </View>

          {facts.days != null ? (
            <View>
              <CardText
                style={[sans(u, 86, 'sans900', 1), styles.center, { letterSpacing: u(-1) }]}
                numberOfLines={1}
              >
                {t('shareCard.days', { count: facts.days })}
              </CardText>
              <CardText style={[sans(u, 21, 'sans900'), styles.center, { marginTop: u(8) }]}>
                {t('shareCard.lodgedToGranted')}
              </CardText>
            </View>
          ) : (
            <CardText style={[sans(u, 64, 'sans900', 1.05), styles.center]} numberOfLines={2}>
              {t('shareCard.grantedHeadline')}
            </CardText>
          )}

          {/* Lodged → granted; without a lodged date the postmark already says when. */}
          {facts.lodged ? (
            <View
              style={[
                styles.row,
                {
                  borderWidth: u(2.5),
                  borderColor: colors.navy,
                  borderRadius: u(radius.ticket),
                  backgroundColor: colors.card,
                  paddingVertical: u(12),
                  paddingHorizontal: u(18),
                  gap: u(14),
                  alignItems: 'center',
                },
              ]}
            >
              <View>
                <CardText style={mono(u, 12, 'muted')}>{t('shareCard.lodged')}</CardText>
                <CardText style={sans(u, 22, 'sans900')}>{facts.lodged}</CardText>
              </View>
              <View style={[styles.row, styles.flex, { alignItems: 'center', gap: u(6) }]}>
                <DashedLine
                  color="rust"
                  thickness={u(2.5)}
                  dash={u(8)}
                  gap={u(6)}
                  style={styles.flex}
                />
                <View style={{ transform: [{ rotate: '90deg' }] }}>
                  <Icon name="plane" size={u(26)} color="rust" />
                </View>
                <DashedLine
                  color="rust"
                  thickness={u(2.5)}
                  dash={u(8)}
                  gap={u(6)}
                  style={styles.flex}
                />
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <CardText style={mono(u, 12, 'muted')}>{t('shareCard.granted')}</CardText>
                <CardText style={sans(u, 22, 'sans900')}>{facts.granted}</CardText>
              </View>
            </View>
          ) : null}
        </View>
      </View>

      <View
        style={[
          styles.row,
          styles.spread,
          { alignItems: 'center', gap: u(16), paddingHorizontal: u(8), paddingBottom: u(4) },
        ]}
      >
        <CardText
          style={[sans(u, 44, 'sans900', 1.1), { color: colors.sunshine, letterSpacing: u(-0.5) }]}
        >
          {t('shareCard.brand')}
        </CardText>
        <View style={{ alignItems: 'flex-end', gap: u(2) }}>
          <CardText style={[sans(u, 19, 'sans900'), { color: colors.onNavy }]}>
            {t('shareCard.grantedFoot')}
          </CardText>
          <CardText style={mono(u, 14, 'sunshine')}>{t('shareCard.site')}</CardText>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row' },
  spread: { justifyContent: 'space-between' },
  center: { textAlign: 'center' },
  cell: { alignItems: 'center' },
  ringInner: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  centered: { alignItems: 'center', justifyContent: 'center' },
  page: {
    flex: 1,
    backgroundColor: colors.card,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  tag: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    borderStyle: 'dotted',
    borderColor: colors.card,
  },
});
