import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import {
  ActionSheet,
  Button,
  Card,
  ConfirmDialog,
  Divider,
  Header,
  ListRow,
  Screen,
  Text,
} from '@/components/ds';
import { useUserId } from '@/features/auth/session';
import {
  isCrewAdmin,
  useBanFromCommunity,
  useCommunity,
  useCommunityBans,
  useCrewMembers,
  useJoinCommunity,
  useLiftBan,
  useMyMemberships,
  useRemoveMember,
  useSetCommunityRole,
  type CrewMember,
  type MemberRole,
} from '@/features/communities/api';
import { PersonRow } from '@/features/profile/components/PersonRow';
import { initials } from '@/features/profile/format';
import { avatarUrl } from '@/lib/storage';
import { colors, space } from '@/theme/tokens';

/** What I may do to another member: the owner manages admins; admins remove members. */
function manageActions(myRole: MemberRole | undefined, theirRole: MemberRole) {
  if (theirRole === 'owner') return { roleChange: null, canRemove: false };
  if (myRole === 'owner') {
    return {
      roleChange: theirRole === 'member' ? ('moderator' as const) : ('member' as const),
      canRemove: true,
    };
  }
  return { roleChange: null, canRemove: myRole === 'moderator' && theirRole === 'member' };
}

/**
 * Who's on board a crew, for its members: owner and admins first, then everyone by
 * when they joined, each with Connect. The owner and admins get a "more" menu per person
 * (make or remove admin, remove or ban from the crew) and, below, the banned list with
 * Lift ban. Phone and desktop: a centred column.
 */
export default function CrewMembers() {
  const { t } = useTranslation();
  const { slug = '' } = useLocalSearchParams<{ slug: string }>();
  const community = useCommunity(slug);
  const me = useUserId();
  const memberships = useMyMemberships();
  const join = useJoinCommunity();
  const setRole = useSetCommunityRole();
  const remove = useRemoveMember();
  const ban = useBanFromCommunity();
  const liftBan = useLiftBan();
  const [managing, setManaging] = useState<CrewMember | null>(null);
  const [removing, setRemoving] = useState<CrewMember | null>(null);
  const [banning, setBanning] = useState<CrewMember | null>(null);
  const crew = community.data;
  const myRole = crew ? memberships.data?.get(crew.id) : undefined;
  const isMember = !!myRole;
  const members = useCrewMembers(isMember ? crew?.id : undefined);
  const bans = useCommunityBans(isCrewAdmin(myRole) ? crew?.id : undefined);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace(`/community/${slug}`));

  const loading = community.isPending || memberships.isPending || (isMember && members.isPending);
  const managed = managing ? manageActions(myRole, managing.role) : null;
  const roleActions = (
    role: Exclude<MemberRole, 'owner'> | null,
    apply: (role: Exclude<MemberRole, 'owner'>) => void,
  ) =>
    role
      ? [
          {
            label:
              role === 'moderator'
                ? t('communities.members.manage.makeAdmin')
                : t('communities.members.manage.removeAdmin'),
            onPress: () => apply(role),
          },
        ]
      : [];

  return (
    <Screen scroll>
      <View style={styles.stack}>
        <Header
          onBack={goBack}
          backLabel={t('common.back')}
          eyebrow={t('communities.members.eyebrow')}
          title={crew?.name ?? t('communities.members.title')}
        />
        {loading ? (
          <ActivityIndicator color={colors.navy} />
        ) : !crew ? (
          <Text variant="body">{t('communities.notFound')}</Text>
        ) : !isMember ? (
          <Card>
            {crew.is_private ? (
              <Text variant="body">{t('communities.private.membersLocked')}</Text>
            ) : (
              <>
                <Text variant="body">{t('communities.members.joinFirst')}</Text>
                <Button
                  label={t('communities.join')}
                  loading={join.isPending}
                  onPress={() => join.mutate(crew.id)}
                />
              </>
            )}
          </Card>
        ) : members.isError ? (
          <Text variant="body">{t('common.error')}</Text>
        ) : (
          <>
            <Text variant="meta" color="muted">
              {t('communities.members.hint', { count: members.data?.length ?? 0 })}
            </Text>
            <Button
              label={t('communities.invite.action')}
              icon="plus"
              variant="secondary"
              onPress={() => router.push(`/community/${crew.slug}/invite`)}
            />
            {(setRole.error || remove.error || ban.error || liftBan.error) && (
              <Text variant="meta" color="rust">
                {t('common.error')}
              </Text>
            )}
            <Card flush>
              {(members.data ?? []).map((m, i) => {
                const { roleChange, canRemove } = manageActions(myRole, m.role);
                const canManage = m.user_id !== me && (roleChange !== null || canRemove);
                return (
                  <View key={m.user_id}>
                    {i > 0 && <Divider />}
                    <PersonRow
                      person={m.profile}
                      badge={
                        [
                          m.role === 'member' ? null : t(`communities.members.roles.${m.role}`),
                          m.user_id === me ? t('communities.members.you') : null,
                        ]
                          .filter(Boolean)
                          .join(' · ') || undefined
                      }
                      more={
                        canManage
                          ? {
                              accessibilityLabel: t('communities.members.manage.a11y', {
                                name: m.profile.display_name,
                              }),
                              onPress: () => setManaging(m),
                            }
                          : undefined
                      }
                    />
                  </View>
                );
              })}
            </Card>
            {(bans.data?.length ?? 0) > 0 && (
              <>
                <Text variant="label" color="rust" accessibilityRole="header">
                  {t('communities.bans.title')}
                </Text>
                <Text variant="meta" color="muted">
                  {t('communities.bans.hint')}
                </Text>
                <Card flush>
                  {(bans.data ?? []).map((b, i) => (
                    <View key={b.user_id}>
                      {i > 0 && <Divider />}
                      <View style={styles.row}>
                        <View style={styles.flex}>
                          <ListRow
                            title={b.profile.display_name}
                            meta={`@${b.profile.handle}`}
                            avatar={{
                              initials: initials(b.profile.display_name),
                              uri: avatarUrl(b.profile.avatar_path),
                            }}
                            right={<></>}
                            onPress={() => router.push(`/profile/${b.profile.handle}`)}
                          />
                        </View>
                        <Button
                          label={t('communities.bans.lift')}
                          variant="secondary"
                          accessibilityLabel={t('communities.bans.liftA11y', {
                            name: b.profile.display_name,
                          })}
                          loading={liftBan.isPending && liftBan.variables?.userId === b.user_id}
                          disabled={liftBan.isPending}
                          onPress={() =>
                            liftBan.mutate({ communityId: crew.id, userId: b.user_id })
                          }
                        />
                      </View>
                    </View>
                  ))}
                </Card>
              </>
            )}
          </>
        )}
      </View>

      <ActionSheet
        visible={!!managing}
        title={managing?.profile.display_name ?? ''}
        actions={
          managing && managed && crew
            ? [
                ...roleActions(managed.roleChange, (role) => {
                  setRole.mutate({ communityId: crew.id, userId: managing.user_id, role });
                  setManaging(null);
                }),
                ...(managed.canRemove
                  ? [
                      {
                        label: t('communities.members.manage.remove'),
                        destructive: true,
                        onPress: () => {
                          setRemoving(managing);
                          setManaging(null);
                        },
                      },
                      {
                        label: t('communities.bans.action'),
                        destructive: true,
                        onPress: () => {
                          setBanning(managing);
                          setManaging(null);
                        },
                      },
                    ]
                  : []),
              ]
            : []
        }
        cancelLabel={t('common.cancel')}
        onCancel={() => setManaging(null)}
      />
      <ConfirmDialog
        visible={!!removing}
        title={t('communities.members.manage.removeTitle', {
          name: removing?.profile.display_name ?? '',
          crew: crew?.name ?? '',
        })}
        body={t('communities.members.manage.removeBody')}
        confirmLabel={t('communities.members.manage.remove')}
        cancelLabel={t('common.cancel')}
        destructive
        loading={remove.isPending}
        onCancel={() => setRemoving(null)}
        onConfirm={() =>
          crew &&
          removing &&
          remove.mutate(
            { communityId: crew.id, userId: removing.user_id },
            { onSuccess: () => setRemoving(null) },
          )
        }
      />
      <ConfirmDialog
        visible={!!banning}
        title={t('communities.bans.confirmTitle', {
          name: banning?.profile.display_name ?? '',
          crew: crew?.name ?? '',
        })}
        body={t('communities.bans.confirmBody')}
        confirmLabel={t('communities.bans.action')}
        cancelLabel={t('common.cancel')}
        destructive
        loading={ban.isPending}
        onCancel={() => setBanning(null)}
        onConfirm={() =>
          crew &&
          banning &&
          ban.mutate(
            { communityId: crew.id, userId: banning.user_id },
            { onSuccess: () => setBanning(null) },
          )
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space[4] },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: space[4],
    backgroundColor: colors.card,
  },
  flex: { flex: 1 },
});
