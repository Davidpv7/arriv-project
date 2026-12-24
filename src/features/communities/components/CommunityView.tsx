import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';

import {
  ActionSheet,
  Button,
  Card,
  ConfirmDialog,
  DashedLine,
  Header,
  IconButton,
  ListScreen,
  Screen,
  Stamp,
  Text,
} from '@/components/ds';
import {
  isCrewAdmin,
  useCommunity,
  useJoinCommunity,
  useJoinRequests,
  useLeaveCommunity,
  useMyBan,
  useMyCommunityInvite,
  useMyJoinRequest,
  useMyMemberships,
  useRequestToJoin,
  useRespondToCommunityInvite,
  useWithdrawJoinRequest,
  type Community,
} from '@/features/communities/api';
import { useCommunityConversationId } from '@/features/chat/api';
import { usePostList } from '@/features/feed/api';
import { PostCard } from '@/features/feed/components/PostCard';
import { asStampColor, communityCode, gateCode } from '@/features/feed/format';
import { ReportDialog } from '@/features/safety/components/ReportDialog';
import { shareLink } from '@/lib/share';
import { crewUrl } from '@/lib/shareLinks';
import { colors, radius, space } from '@/theme/tokens';

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/communities'));

/**
 * A crew: gate sign, actions, then its postcards.
 * `embedded`: shown beside the departures board on desktop (no back button).
 */
export function CommunityView({ slug, embedded = false }: { slug: string; embedded?: boolean }) {
  const { t } = useTranslation();
  const community = useCommunity(slug);

  if (community.isPending) {
    return (
      <Screen>
        <ActivityIndicator color={colors.navy} />
      </Screen>
    );
  }
  if (!community.data) {
    return (
      <Screen scroll>
        <Header
          onBack={embedded ? undefined : goBack}
          backLabel={t('common.back')}
          title={t('communities.notFound')}
        />
      </Screen>
    );
  }
  return <CommunityFeed community={community.data} embedded={embedded} />;
}

function CommunityFeed({ community, embedded }: { community: Community; embedded: boolean }) {
  const { t } = useTranslation();
  const posts = usePostList({ communityId: community.id });
  const items = posts.data?.pages.flatMap((p) => p.posts) ?? [];
  const memberships = useMyMemberships();
  // Private crews: posts are for members (RLS returns none to anyone else).
  const locked =
    community.is_private && memberships.isSuccess && !memberships.data.has(community.id);

  return (
    <ListScreen
      data={items}
      keyExtractor={(p) => p.id}
      renderItem={({ item }) => <PostCard post={item} />}
      ListHeaderComponent={<GateSign community={community} embedded={embedded} />}
      ListEmptyComponent={
        posts.isPending ? (
          <ActivityIndicator color={colors.navy} />
        ) : (
          <Card>
            <Text variant="body" color="muted">
              {locked ? t('communities.private.postsLocked') : t('communities.noPosts')}
            </Text>
          </Card>
        )
      }
      onEndReached={() => {
        if (posts.hasNextPage && !posts.isFetchingNextPage) void posts.fetchNextPage();
      }}
      onEndReachedThreshold={0.5}
      refreshing={posts.isRefetching && !posts.isFetchingNextPage}
      onRefresh={() => void posts.refetch()}
    />
  );
}

/**
 * Header styled as an airport gate sign: gate and kind, name, description, then one main
 * action (write, or join) and two quiet ones (who's on board, crew chat). Leaving and
 * reporting live in the "more" menu.
 */
function GateSign({ community, embedded }: { community: Community; embedded: boolean }) {
  const { t } = useTranslation();
  const memberships = useMyMemberships();
  const join = useJoinCommunity();
  const leave = useLeaveCommunity();
  const [menu, setMenu] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [copied, setCopied] = useState(false);
  const afterMenu = useRef<(() => void) | null>(null);
  const role = memberships.data?.get(community.id);
  const room = useCommunityConversationId(role ? community.id : undefined);
  const myInvite = useMyCommunityInvite(memberships.isSuccess && !role ? community.id : undefined);
  const respond = useRespondToCommunityInvite();
  const outsider = memberships.isSuccess && !role;
  const myBan = useMyBan(outsider ? community.id : undefined);
  const myRequest = useMyJoinRequest(outsider && community.is_private ? community.id : undefined);
  const requestToJoin = useRequestToJoin();
  const withdraw = useWithdrawJoinRequest();
  const requests = useJoinRequests(
    community.is_private && isCrewAdmin(role) ? community.id : undefined,
  );

  useEffect(() => {
    if (!copied) return;
    const done = setTimeout(() => setCopied(false), 3000);
    return () => clearTimeout(done);
  }, [copied]);

  // Anyone can share the crew's link outside Arriv (a computer without a share sheet
  // copies it instead).
  const shareAction = {
    label: t('communities.share.action'),
    onPress: () => {
      setMenu(false);
      const share = () =>
        void shareLink({
          message: t('communities.share.message', { name: community.name }),
          url: crewUrl(community.slug),
        }).then((result) => setCopied(result === 'copied'));
      // iOS drops a share sheet opened while the menu is still closing, so wait for it.
      if (Platform.OS === 'ios') afterMenu.current = share;
      else share();
    },
  };

  // Any member invites. Owner and admins edit the crew. Owners can't leave (they hand
  // over first) and don't report their own crew.
  const inviteAction = {
    label: t('communities.invite.action'),
    onPress: () => {
      setMenu(false);
      router.push(`/community/${community.slug}/invite`);
    },
  };
  const editAction = {
    label: t('communities.edit.action'),
    onPress: () => {
      setMenu(false);
      router.push(`/community/${community.slug}/edit`);
    },
  };
  const menuActions =
    role === 'owner'
      ? [shareAction, inviteAction, editAction]
      : [
          shareAction,
          ...(role ? [inviteAction] : []),
          ...(role === 'moderator' ? [editAction] : []),
          ...(role
            ? [
                {
                  label: t('communities.leave'),
                  destructive: true,
                  onPress: () => {
                    setMenu(false);
                    setConfirmLeave(true);
                  },
                },
              ]
            : []),
          {
            label: t('report.title.community'),
            onPress: () => {
              setMenu(false);
              setReporting(true);
            },
          },
        ];

  return (
    <View style={styles.header}>
      <Header
        onBack={embedded ? undefined : goBack}
        backLabel={t('common.back')}
        right={
          menuActions.length > 0 ? (
            <IconButton
              icon="more"
              accessibilityLabel={t('communities.more')}
              onPress={() => setMenu(true)}
            />
          ) : undefined
        }
      />
      <ActionSheet
        visible={menu}
        title={community.name}
        actions={menuActions}
        cancelLabel={t('common.cancel')}
        onCancel={() => setMenu(false)}
        onDismiss={() => {
          const next = afterMenu.current;
          afterMenu.current = null;
          next?.();
        }}
      />
      <ReportDialog
        target={reporting ? { type: 'community', id: community.id } : null}
        onClose={() => setReporting(false)}
      />

      <View style={styles.sign}>
        <View style={styles.signTop}>
          <View style={styles.flex}>
            <Text variant="label" color="sunshine">
              {[
                t('communities.gate', { code: gateCode(community.city) }),
                t(`communities.kinds.${community.kind}`),
                community.is_private ? t('communities.private.label') : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
            <Text variant="title" color="onNavy" accessibilityRole="header">
              {community.name}
            </Text>
            {(role === 'owner' || role === 'moderator') && (
              <Text variant="label" color="onNavyMuted">
                {role === 'owner' ? t('communities.owner') : t('communities.admin')}
              </Text>
            )}
            {copied && (
              <Text variant="label" color="sunshine" accessibilityLiveRegion="polite">
                {t('communities.share.copied')}
              </Text>
            )}
          </View>
          <Stamp
            label={communityCode(community)}
            fill={asStampColor(community.stamp_color)}
            tilt="md"
            accessibilityLabel={community.name}
          />
        </View>
        {community.description ? (
          <Text variant="body" color="onNavy">
            {community.description}
          </Text>
        ) : null}

        <DashedLine color="boardDivider" />

        {role ? (
          <View style={styles.actions}>
            <Button
              label={t('communities.writePostcard')}
              icon="plus"
              fullWidth
              onPress={() =>
                router.push({ pathname: '/compose', params: { community: community.id } })
              }
            />
            <View style={styles.pair}>
              <View style={styles.flex}>
                <Button
                  label={t('communities.onBoard', { count: community.member_count })}
                  icon="communities"
                  variant="onNavy"
                  fullWidth
                  onPress={() => router.push(`/community/${community.slug}/members`)}
                />
              </View>
              {room.data && (
                <View style={styles.flex}>
                  <Button
                    label={t('communities.chat')}
                    icon="chat"
                    variant="onNavy"
                    fullWidth
                    onPress={() => router.push(`/conversation/${room.data}`)}
                  />
                </View>
              )}
            </View>
            {community.is_private && isCrewAdmin(role) && (
              <Button
                label={t('communities.requests.open', { count: requests.data?.length ?? 0 })}
                icon="lock"
                variant="onNavy"
                fullWidth
                onPress={() => router.push(`/community/${community.slug}/requests`)}
              />
            )}
          </View>
        ) : myBan.data ? (
          <View style={styles.actions}>
            <Text variant="body" color="onNavy">
              {t('communities.bans.youreBanned')}
            </Text>
            <Text variant="label" color="onNavyMuted">
              {t('communities.onBoard', { count: community.member_count })}
            </Text>
          </View>
        ) : myInvite.data ? (
          <View style={styles.actions}>
            <Text variant="body" color="onNavy">
              {t('communities.invite.youreInvited', {
                name: myInvite.data.inviter?.display_name ?? t('notifications.someone'),
              })}
            </Text>
            <Text variant="label" color="onNavyMuted">
              {t('communities.onBoard', { count: community.member_count })}
            </Text>
            <View style={styles.pair}>
              <View style={styles.flex}>
                <Button
                  label={t('communities.invite.decline')}
                  variant="onNavy"
                  fullWidth
                  disabled={respond.isPending}
                  onPress={() => respond.mutate({ communityId: community.id, accept: false })}
                />
              </View>
              <View style={styles.flex}>
                <Button
                  label={t('communities.invite.accept')}
                  fullWidth
                  loading={respond.isPending}
                  onPress={() => respond.mutate({ communityId: community.id, accept: true })}
                />
              </View>
            </View>
          </View>
        ) : community.is_private ? (
          <View style={styles.actions}>
            <Text variant="body" color="onNavy">
              {myRequest.data ? t('communities.private.requested') : t('communities.private.about')}
            </Text>
            <Text variant="label" color="onNavyMuted">
              {t('communities.onBoard', { count: community.member_count })}
            </Text>
            {myRequest.data ? (
              <Button
                label={t('communities.private.withdraw')}
                variant="onNavy"
                fullWidth
                loading={withdraw.isPending}
                onPress={() => withdraw.mutate(community.id)}
              />
            ) : (
              <Button
                label={t('communities.private.request')}
                icon="lock"
                fullWidth
                disabled={myRequest.isPending}
                loading={requestToJoin.isPending}
                onPress={() => requestToJoin.mutate(community.id)}
              />
            )}
          </View>
        ) : (
          <View style={styles.actions}>
            <Text variant="label" color="onNavyMuted">
              {t('communities.onBoard', { count: community.member_count })}
            </Text>
            <Button
              label={t('communities.join')}
              fullWidth
              loading={join.isPending}
              onPress={() => join.mutate(community.id)}
            />
          </View>
        )}
        {(join.error || leave.error || respond.error || requestToJoin.error || withdraw.error) && (
          <Text variant="meta" color="sunshine">
            {t('common.error')}
          </Text>
        )}
      </View>
      <Text variant="label" color="rust" accessibilityRole="header">
        {t('communities.posts')}
      </Text>
      <ConfirmDialog
        visible={confirmLeave}
        title={t('communities.leaveTitle', { name: community.name })}
        body={
          community.is_private ? t('communities.private.leaveBody') : t('communities.leaveBody')
        }
        confirmLabel={t('communities.leave')}
        cancelLabel={t('common.cancel')}
        destructive
        loading={leave.isPending}
        onCancel={() => setConfirmLeave(false)}
        onConfirm={() => leave.mutate(community.id, { onSuccess: () => setConfirmLeave(false) })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: space[4], marginBottom: space[4] },
  sign: {
    backgroundColor: colors.navy,
    borderRadius: radius.card,
    padding: space[5],
    gap: space[3],
  },
  signTop: { flexDirection: 'row', gap: space[3], alignItems: 'flex-start' },
  flex: { flex: 1, gap: space[1] },
  actions: { gap: space[3] },
  pair: { flexDirection: 'row', gap: space[3] },
});
