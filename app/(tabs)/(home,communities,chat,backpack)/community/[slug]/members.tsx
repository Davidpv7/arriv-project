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
  Screen,
  Text,
} from '@/components/ds';
import { useUserId } from '@/features/auth/session';
import {
  useCommunity,
  useCrewMembers,
  useJoinCommunity,
  useMyMemberships,
  useRemoveMember,
  useSetCommunityRole,
  type CrewMember,
  type MemberRole,
} from '@/features/communities/api';
import { PersonRow } from '@/features/profile/components/PersonRow';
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
 * (make or remove admin, remove from the crew). Phone and desktop: a centred column.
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
  const [managing, setManaging] = useState<CrewMember | null>(null);
  const [removing, setRemoving] = useState<CrewMember | null>(null);
  const crew = community.data;
  const myRole = crew ? memberships.data?.get(crew.id) : undefined;
  const isMember = !!myRole;
  const members = useCrewMembers(isMember ? crew?.id : undefined);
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
            {(setRole.error || remove.error) && (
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
    </Screen>
  );
}

const styles = StyleSheet.create({
  stack: { gap: space[4] },
});
