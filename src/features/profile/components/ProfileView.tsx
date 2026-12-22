import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import {
  ActionSheet,
  BadgeStamp,
  Button,
  Card,
  ConfirmDialog,
  DashedLine,
  Header,
  Icon,
  IconButton,
  PassportCover,
  Screen,
  Text,
  type IconName,
  useIsWide,
} from '@/components/ds';
import { useUserId } from '@/features/auth/session';
import { useStartDirect } from '@/features/chat/api';
import { useJoinedCommunities } from '@/features/communities/api';
import { usePostList } from '@/features/feed/api';
import { PostCard } from '@/features/feed/components/PostCard';
import { useStamps } from '@/features/journey/api';
import { StampTile } from '@/features/journey/components/StampTile';
import {
  useAcceptConnection,
  useConnectionCount,
  useConnectionState,
  useMyConnections,
  useProfileByHandle,
  useRemoveConnection,
  useRequestConnection,
  type ProfileWithVisa,
} from '@/features/profile/api';
import { passportBadges } from '@/features/profile/badges';
import { initials, monthYear, visaStage, visaText } from '@/features/profile/format';
import { daysUntil, findCountry } from '@/features/profile/places';
import { useBlockUser } from '@/features/safety/api';
import { ReportDialog } from '@/features/safety/components/ReportDialog';
import { avatarUrl } from '@/lib/storage';
import { colors, radius, shadow, space, touchTarget } from '@/theme/tokens';

/**
 * A profile: passport, details, stamps, crews and postcards. `asTab`: your own profile as
 * the Profile tab, with a title instead of a back button and shortcuts to your Backpack,
 * Journey and Settings.
 */
export function ProfileView({ handle, asTab = false }: { handle: string; asTab?: boolean }) {
  const { t } = useTranslation();
  const me = useUserId();
  const profile = useProfileByHandle(handle);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const wide = useIsWide();

  if (profile.isPending) {
    return (
      <Screen>
        <ActivityIndicator color={colors.navy} />
      </Screen>
    );
  }

  if (!profile.data) {
    return (
      <Screen scroll>
        <View style={styles.stack}>
          <Header onBack={goBack} backLabel={t('common.back')} title={t('profile.notFound')} />
          <Text variant="body" color="muted">
            {profile.isError ? t('common.error') : t('profile.notFoundBody')}
          </Text>
        </View>
      </Screen>
    );
  }

  const p = profile.data;
  const isMe = p.id === me;
  const badges = passportBadges(p.badges);

  const identity = (
    <>
      {asTab ? (
        // The tab's title and the settings button share one row.
        <View style={styles.tabHead}>
          <View style={styles.tabTitle}>
            <Header eyebrow={t('profile.tab.eyebrow')} title={t('profile.tab.title')} />
          </View>
          {isMe ? (
            <View style={styles.tabAction}>
              <IconButton
                icon="settings"
                accessibilityLabel={t('profile.settings')}
                onPress={() => router.push('/settings')}
              />
            </View>
          ) : (
            <OtherMenu profile={p} />
          )}
        </View>
      ) : (
        <Header
          onBack={goBack}
          backLabel={t('common.back')}
          right={
            isMe ? (
              <IconButton
                icon="settings"
                accessibilityLabel={t('profile.settings')}
                onPress={() => router.push('/settings')}
              />
            ) : (
              <OtherMenu profile={p} />
            )
          }
        />
      )}
      <PassportCover
        eyebrow={t('profile.eyebrow')}
        name={p.display_name}
        handle={p.handle}
        initials={initials(p.display_name)}
        avatarUri={avatarUrl(p.avatar_path)}
        route={
          findCountry(p.origin_country)
            ? t('profile.route', { from: findCountry(p.origin_country)!.alpha3 })
            : undefined
        }
        since={
          monthYear(p.arrived_on)
            ? t(daysUntil(p.arrived_on) ? 'profile.arriving' : 'profile.since', {
                date: monthYear(p.arrived_on),
              })
            : undefined
        }
        bio={p.bio}
      >
        {badges.length > 0 ? (
          <View style={styles.badges}>
            {badges.map(({ badge, icon, fill }, i) => (
              <BadgeStamp
                key={badge}
                label={t(`profile.badges.${badge}`)}
                icon={icon}
                fill={fill}
                direction={i % 2 ? 1 : -1}
              />
            ))}
          </View>
        ) : null}
        <PassportFacts profile={p} isMe={isMe} />
        {isMe ? (
          <Button
            label={t('profile.edit')}
            variant="onNavy"
            icon="edit"
            onPress={() => router.push('/profile/edit')}
          />
        ) : (
          <ConnectionActions profile={p} />
        )}
      </PassportCover>

      <ProfileLinks profile={p} isMe={isMe} />
    </>
  );
  const activity = (
    <>
      <StampsRow userId={p.id} isMe={isMe} handle={p.handle} name={p.display_name} />
      <ProfilePosts authorId={p.id} />
    </>
  );

  // Desktop: passport and details on the left, stamps, crews and postcards on the right.
  if (wide) {
    return (
      <Screen scroll maxWidth={1120}>
        <View style={styles.columns}>
          <View style={[styles.stack, styles.left]}>{identity}</View>
          <View style={[styles.stack, styles.flex]}>{activity}</View>
        </View>
      </Screen>
    );
  }
  return (
    <Screen scroll>
      <View style={styles.stack}>
        {identity}
        {activity}
      </View>
    </Screen>
  );
}

/**
 * Small buttons under the passport. Yours: My Backpack and My crews. Someone else's:
 * their crews (hidden when they have none).
 */
function ProfileLinks({ profile, isMe }: { profile: ProfileWithVisa; isMe: boolean }) {
  const { t } = useTranslation();
  const crews = useJoinedCommunities(profile.id);
  const count = crews.data?.length ?? 0;
  const openCrews = () => router.push(`/profile/${profile.handle}/crews`);
  if (isMe) {
    return (
      <View style={styles.links}>
        <LinkTile
          icon="backpack"
          label={t('profile.tab.backpack')}
          onPress={() => router.push('/backpack')}
          compact
        />
        <LinkTile
          icon="communities"
          label={t('profile.myCrews')}
          count={count}
          onPress={openCrews}
          compact
        />
      </View>
    );
  }
  if (count === 0) return null;
  return (
    <LinkTile
      icon="communities"
      label={t('profile.theirCrews', { name: firstName(profile.display_name) })}
      count={count}
      onPress={openCrews}
    />
  );
}

function LinkTile({
  icon,
  label,
  count,
  onPress,
  compact = false,
}: {
  icon: IconName;
  label: string;
  count?: number;
  onPress: () => void;
  /** Two side by side: no arrow, so the words fit. */
  compact?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="link"
      accessibilityLabel={count === undefined ? label : `${label}, ${count}`}
      style={({ pressed }) => [
        styles.link,
        compact && styles.linkCompact,
        pressed && styles.pressed,
      ]}
    >
      <Icon name={icon} size={22} />
      <Text variant="heading" style={styles.linkLabel} numberOfLines={1}>
        {label}
      </Text>
      {count !== undefined && (
        <Text variant="label" color="muted">
          {count}
        </Text>
      )}
      {!compact && <Icon name="chevronRight" size={18} color="muted" />}
    </Pressable>
  );
}

const firstName = (name: string) => name.split(' ')[0] ?? name;

/** Journey stamps this viewer may see (the database applies each stamp's visibility). */
function StampsRow({
  userId,
  isMe,
  handle,
  name,
}: {
  userId: string;
  isMe: boolean;
  handle: string;
  name: string;
}) {
  const { t } = useTranslation();
  const stamps = useStamps(userId);
  const items = (stamps.data ?? []).slice(0, STAMPS_SHOWN);
  if (!isMe && items.length === 0) return null;
  const journey = isMe ? ('/journey' as const) : (`/profile/${handle}/journey` as const);
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <Text variant="label" color="rust" accessibilityRole="header" style={styles.flex}>
          {t('profile.stamps')}
        </Text>
        {items.length > 0 && (
          <Pressable
            onPress={() => router.push(journey)}
            accessibilityRole="link"
            style={({ pressed }) => [styles.headLink, pressed && styles.pressed]}
          >
            <Text variant="meta" color="rust">
              {isMe
                ? t('profile.seeMyJourney')
                : t('profile.seeJourney', { name: firstName(name) })}
            </Text>
          </Pressable>
        )}
      </View>
      {items.length === 0 ? (
        <Card>
          <Text variant="body" color="muted">
            {t('profile.stampsEmptyMine')}
          </Text>
          <Button
            label={t('profile.addFirstStamp')}
            variant="secondary"
            icon="plus"
            onPress={() => router.push('/new-stamp/kind')}
          />
        </Card>
      ) : (
        <View style={styles.journeyStamps}>
          {items.map((stamp, i) => (
            <StampTile
              key={stamp.id}
              stamp={stamp}
              index={i}
              size={96}
              onPress={() => router.push(isMe ? `/journey/${stamp.id}` : journey)}
            />
          ))}
        </View>
      )}
    </View>
  );
}

/** The person's postcards (first 20; RLS decides what this viewer may see). */
function ProfilePosts({ authorId }: { authorId: string }) {
  const { t } = useTranslation();
  const posts = usePostList({ authorId });
  const items = posts.data?.pages.flatMap((pg) => pg.posts) ?? [];
  return (
    <View style={styles.section}>
      <Text variant="label" color="rust" accessibilityRole="header">
        {t('profile.postcards')}
      </Text>
      {posts.isPending ? (
        <ActivityIndicator color={colors.navy} />
      ) : items.length === 0 ? (
        <Card>
          <Text variant="body" color="muted">
            {t('profile.postcardsEmpty')}
          </Text>
        </Card>
      ) : (
        <>
          {items.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
          {posts.hasNextPage && (
            <Button
              label={t('feed.loadMore')}
              variant="secondary"
              loading={posts.isFetchingNextPage}
              onPress={() => void posts.fetchNextPage()}
            />
          )}
        </>
      )}
    </View>
  );
}

/** Visa and connections, as two fields inside the passport. */
function PassportFacts({ profile, isMe }: { profile: ProfileWithVisa; isMe: boolean }) {
  const { t } = useTranslation();
  const count = useConnectionCount(profile.id);
  const mine = useMyConnections();
  const incoming = isMe
    ? (mine.data ?? []).filter((c) => c.status === 'pending' && c.direction === 'incoming').length
    : 0;
  const text = visaText(profile.visa);
  const subclass = profile.visa?.visa_subclass;
  const stage = visaStage(profile.visa);
  const base = text ? (subclass ? t('profile.visaSubclass', { subclass }) : text) : null;
  const visa = base
    ? stage
      ? `${base} · ${t(`profile.visaStages.${stage}`)}`
      : base
    : t('profile.visaHidden');
  const visaNote =
    isMe && profile.visa
      ? t('profile.visibleTo', { who: t(`visibility.${profile.visa.visibility}`) })
      : undefined;
  return (
    <>
      <DashedLine color="boardDivider" />
      <View style={styles.facts}>
        <Fact
          label={t('profile.visa')}
          value={visa}
          note={visaNote}
          onPress={isMe ? () => router.push('/profile/edit') : undefined}
        />
        <Fact
          label={t('profile.connectionsLabel')}
          value={t('profile.connections', { count: count.data ?? 0 })}
          note={incoming > 0 ? t('profile.requests', { count: incoming }) : undefined}
          onPress={isMe ? () => router.push('/connections') : undefined}
        />
      </View>
    </>
  );
}

function Fact({
  label,
  value,
  note,
  onPress,
}: {
  label: string;
  value: string;
  note?: string;
  onPress?: () => void;
}) {
  const body = (
    <>
      <Text variant="label" color="onNavyMuted">
        {label}
      </Text>
      <Text variant="heading" color="onNavy" style={styles.factValue}>
        {value}
      </Text>
      {note ? (
        <Text variant="meta" color="onNavyMuted">
          {note}
        </Text>
      ) : null}
    </>
  );
  if (!onPress) {
    return (
      <View
        style={styles.fact}
        accessible
        accessibilityLabel={[label, value, note].filter(Boolean).join(', ')}
      >
        {body}
      </View>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={[label, value, note].filter(Boolean).join(', ')}
      style={({ pressed }) => [styles.fact, pressed && styles.pressed]}
    >
      {body}
    </Pressable>
  );
}

function ConnectionActions({ profile }: { profile: ProfileWithVisa }) {
  const { t } = useTranslation();
  const state = useConnectionState(profile.id);
  const request = useRequestConnection();
  const accept = useAcceptConnection();
  const remove = useRemoveConnection();
  const [confirmRemove, setConfirmRemove] = useState(false);

  if (!state.data) return <ActivityIndicator color={colors.onNavy} />;
  const busy = request.isPending || accept.isPending || remove.isPending;

  return (
    <View style={styles.actions}>
      <MessageButton profileId={profile.id} />
      {state.data.kind === 'none' && (
        <Button
          label={t('profile.connect')}
          loading={busy}
          onPress={() => request.mutate(profile.id)}
        />
      )}
      {state.data.kind === 'outgoing' && (
        <Button
          label={t('profile.cancelRequest')}
          variant="onNavy"
          loading={busy}
          onPress={() => remove.mutate(profile.id)}
        />
      )}
      {state.data.kind === 'incoming' && (
        <>
          <Button
            label={t('profile.accept')}
            loading={accept.isPending}
            disabled={busy}
            onPress={() => accept.mutate(profile.id)}
          />
          <Button
            label={t('profile.decline')}
            variant="onNavy"
            disabled={busy}
            onPress={() => remove.mutate(profile.id)}
          />
        </>
      )}
      {state.data.kind === 'connected' && (
        <Button
          label={t('profile.connected')}
          variant="onNavy"
          icon="check"
          onPress={() => setConfirmRemove(true)}
          accessibilityHint={t('profile.remove')}
        />
      )}
      {(request.error || accept.error || remove.error) && (
        <Text variant="meta" color="sunshine">
          {t('common.error')}
        </Text>
      )}
      <ConfirmDialog
        visible={confirmRemove}
        title={t('profile.removeTitle', { name: profile.display_name })}
        body={t('profile.removeBody')}
        confirmLabel={t('profile.remove')}
        cancelLabel={t('common.cancel')}
        destructive
        loading={remove.isPending}
        onCancel={() => setConfirmRemove(false)}
        onConfirm={() => remove.mutate(profile.id, { onSuccess: () => setConfirmRemove(false) })}
      />
    </View>
  );
}

/** Opens (or starts) the direct chat with this person. */
function MessageButton({ profileId }: { profileId: string }) {
  const { t } = useTranslation();
  const start = useStartDirect();
  return (
    <Button
      label={t('chat.message')}
      icon="chat"
      variant="onNavy"
      loading={start.isPending}
      onPress={() =>
        start.mutate(profileId, { onSuccess: (id) => router.push(`/conversation/${id}`) })
      }
    />
  );
}

function OtherMenu({ profile }: { profile: ProfileWithVisa }) {
  const { t } = useTranslation();
  const block = useBlockUser();
  const [menu, setMenu] = useState(false);
  const [open, setOpen] = useState(false);
  const [reporting, setReporting] = useState(false);
  return (
    <>
      <IconButton
        icon="more"
        accessibilityLabel={t('profile.moreA11y')}
        onPress={() => setMenu(true)}
      />
      <ActionSheet
        visible={menu}
        title={profile.display_name}
        actions={[
          {
            label: t('report.action'),
            onPress: () => {
              setMenu(false);
              setReporting(true);
            },
          },
          {
            label: t('profile.block'),
            destructive: true,
            onPress: () => {
              setMenu(false);
              setOpen(true);
            },
          },
        ]}
        cancelLabel={t('common.cancel')}
        onCancel={() => setMenu(false)}
      />
      <ReportDialog
        target={reporting ? { type: 'profile', id: profile.id } : null}
        onClose={() => setReporting(false)}
      />
      <ConfirmDialog
        visible={open}
        title={t('profile.blockTitle', { name: profile.display_name })}
        body={t('profile.blockBody')}
        confirmLabel={t('profile.block')}
        cancelLabel={t('common.cancel')}
        destructive
        loading={block.isPending}
        onCancel={() => setOpen(false)}
        onConfirm={() =>
          block.mutate(profile.id, {
            onSuccess: () => {
              setOpen(false);
              router.replace('/');
            },
          })
        }
      />
    </>
  );
}

const styles = StyleSheet.create({
  tabHead: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  tabTitle: { flex: 1 },
  // Matches the header bar, which lets icon buttons sit in the screen's padding.
  tabAction: { marginRight: -10 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: space[3] },
  stack: { gap: space[5] },
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: space[6] + space[2] },
  left: { width: 400 },
  flex: { flex: 1 },
  section: { gap: space[3] },
  stamps: { flexDirection: 'row', flexWrap: 'wrap', gap: space[4], paddingVertical: space[1] },
  journeyStamps: { flexDirection: 'row', gap: space[2], paddingVertical: space[2] },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space[3], alignItems: 'center' },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  headLink: { minHeight: touchTarget, justifyContent: 'center' },
  facts: { flexDirection: 'row', gap: space[4] },
  fact: { flex: 1, minHeight: touchTarget, gap: 2 },
  factValue: { fontSize: 16, lineHeight: 20 },
  links: { flexDirection: 'row', gap: space[3] },
  link: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    minHeight: 52,
    paddingHorizontal: space[4],
    backgroundColor: colors.card,
    borderRadius: radius.ticket,
    ...shadow.paper,
  },
  linkCompact: { paddingHorizontal: space[3] },
  linkLabel: { flex: 1, fontSize: 15, lineHeight: 20 },
  pressed: { opacity: 0.8 },
});

/** Stamps shown on a profile; the rest are in the Journey. */
const STAMPS_SHOWN = 3;
