import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState, type ComponentRef, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';

import {
  ActionSheet,
  Avatar,
  Card,
  ConfirmDialog,
  Header,
  IconButton,
  Input,
  Screen,
  Text,
  NameTag,
} from '@/components/ds';
import { useUserId } from '@/features/auth/session';
import { useMyMemberships } from '@/features/communities/api';
import {
  useAddComment,
  useComments,
  useDeleteComment,
  useDeletePost,
  usePost,
  type Comment,
} from '@/features/feed/api';
import { PostCard } from '@/features/feed/components/PostCard';
import { relativeTime } from '@/features/feed/format';
import { nameBadge } from '@/features/profile/badges';
import { initials } from '@/features/profile/format';
import { ReportDialog } from '@/features/safety/components/ReportDialog';
import { avatarUrl } from '@/lib/storage';
import { colors, space } from '@/theme/tokens';

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

export default function PostScreen() {
  const { t } = useTranslation();
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const me = useUserId();
  const post = usePost(id);
  const memberships = useMyMemberships();
  const deletePost = useDeletePost();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [menu, setMenu] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [replyTo, setReplyTo] = useState<Comment | null>(null);
  const commentInput = useRef<ComponentRef<typeof TextInput>>(null);

  if (post.isPending) {
    return (
      <Screen>
        <ActivityIndicator color={colors.navy} />
      </Screen>
    );
  }
  if (!post.data) {
    return (
      <Screen scroll>
        <View style={styles.stack}>
          <Header onBack={goBack} backLabel={t('common.back')} title={t('post.notFound')} />
          <Text variant="body" color="muted">
            {t('post.notFoundBody')}
          </Text>
        </View>
      </Screen>
    );
  }

  const p = post.data;
  const isAuthor = p.author_id === me;
  const role = p.community_id ? memberships.data?.get(p.community_id) : undefined;
  const isMod = role === 'owner' || role === 'moderator';
  const canDelete = isAuthor || isMod;

  return (
    <Screen
      scroll
      edges={['top']}
      // Pinned under the comments so it's always in view and rides up with the keyboard.
      footer={
        <CommentComposer
          postId={p.id}
          replyTo={replyTo}
          onCancelReply={() => setReplyTo(null)}
          inputRef={commentInput}
        />
      }
    >
      <View style={styles.stack}>
        <Header
          onBack={goBack}
          backLabel={t('common.back')}
          right={
            <IconButton
              icon="more"
              accessibilityLabel={t('post.moreA11y')}
              onPress={() => setMenu(true)}
            />
          }
        />
        <PostCard post={p} compact={false} />
        <Comments
          postId={p.id}
          canModerate={isMod}
          onReply={(c) => {
            setReplyTo(c);
            commentInput.current?.focus();
          }}
        />
      </View>
      <ActionSheet
        visible={menu}
        title={t('post.title')}
        actions={[
          ...(isAuthor
            ? []
            : [
                {
                  label: t('report.action'),
                  onPress: () => {
                    setMenu(false);
                    setReporting(true);
                  },
                },
              ]),
          ...(canDelete
            ? [
                {
                  label: isAuthor ? t('feed.deletePost') : t('feed.removePost'),
                  destructive: true,
                  onPress: () => {
                    setMenu(false);
                    setConfirmDelete(true);
                  },
                },
              ]
            : []),
        ]}
        cancelLabel={t('common.cancel')}
        onCancel={() => setMenu(false)}
      />
      <ReportDialog
        target={reporting ? { type: 'post', id: p.id } : null}
        onClose={() => setReporting(false)}
      />
      <ConfirmDialog
        visible={confirmDelete}
        title={isAuthor ? t('feed.deleteTitle') : t('feed.removeTitle')}
        body={t('feed.deleteBody')}
        confirmLabel={isAuthor ? t('feed.deletePost') : t('feed.removePost')}
        cancelLabel={t('common.cancel')}
        destructive
        loading={deletePost.isPending}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() =>
          deletePost.mutate(p.id, {
            onSuccess: () => {
              setConfirmDelete(false);
              goBack();
            },
          })
        }
      />
    </Screen>
  );
}

/** The comment box pinned under a post's comments; shows who you're replying to. */
function CommentComposer({
  postId,
  replyTo,
  onCancelReply,
  inputRef,
}: {
  postId: string;
  replyTo: Comment | null;
  onCancelReply: () => void;
  inputRef: RefObject<ComponentRef<typeof TextInput> | null>;
}) {
  const { t } = useTranslation();
  const add = useAddComment(postId);
  const [body, setBody] = useState('');

  const send = () => {
    if (!body.trim()) return;
    add.mutate(
      { body, parentId: replyTo?.id ?? null },
      {
        onSuccess: () => {
          setBody('');
          onCancelReply();
        },
      },
    );
  };

  return (
    <View style={styles.composer}>
      {replyTo && (
        <View style={styles.replying}>
          <Text variant="meta" color="muted" style={styles.flex}>
            {t('post.replyingTo', { name: replyTo.author?.display_name ?? '' })}
          </Text>
          <IconButton
            icon="close"
            accessibilityLabel={t('post.cancelReply')}
            onPress={onCancelReply}
          />
        </View>
      )}
      <View style={styles.composerRow}>
        <View style={styles.flex}>
          <Input
            ref={inputRef}
            label={t('post.write')}
            hideLabel
            placeholder={t('post.writePlaceholder')}
            value={body}
            onChangeText={setBody}
            multiline
            maxLength={1000}
            doneBar={false}
            style={styles.composerInput}
            error={add.error ? t('common.error') : undefined}
          />
        </View>
        <IconButton
          icon="send"
          filled
          accessibilityLabel={t('post.send')}
          onPress={send}
          disabled={!body.trim() || add.isPending}
        />
      </View>
    </View>
  );
}

function Comments({
  postId,
  canModerate,
  onReply,
}: {
  postId: string;
  canModerate: boolean;
  onReply: (comment: Comment) => void;
}) {
  const { t } = useTranslation();
  const me = useUserId();
  const comments = useComments(postId);
  const remove = useDeleteComment(postId);
  const [toDelete, setToDelete] = useState<string | null>(null);
  const [reporting, setReporting] = useState<string | null>(null);

  const all = comments.data ?? [];
  const topLevel = all.filter((c) => !c.parent_id);
  const replies = (id: string) => all.filter((c) => c.parent_id === id);

  const renderComment = (c: Comment, isReply: boolean) => (
    <View key={c.id} style={[styles.comment, isReply && styles.reply]}>
      <Pressable
        onPress={() => c.author && router.push(`/profile/${c.author.handle}`)}
        accessibilityRole="link"
        accessibilityLabel={c.author?.display_name}
      >
        <Avatar
          initials={initials(c.author?.display_name ?? '?')}
          uri={avatarUrl(c.author?.avatar_path)}
          size={isReply ? 28 : 36}
          fill="sky"
        />
      </Pressable>
      <View style={styles.commentBody}>
        <View style={styles.commentHead}>
          <Text variant="meta" style={styles.commentName}>
            {c.author?.display_name}
          </Text>
          {nameBadge(c.author?.badges) ? (
            <NameTag label={t(`profile.badges.${nameBadge(c.author?.badges)!}`)} />
          ) : null}
          <Text variant="label" color="muted">
            {relativeTime(t, c.created_at)}
          </Text>
        </View>
        <Text variant="body">{c.body}</Text>
        <View style={styles.commentActions}>
          {!isReply && (
            <Pressable
              onPress={() => onReply(c)}
              accessibilityRole="button"
              accessibilityLabel={t('post.reply')}
              hitSlop={10}
              style={styles.textButton}
            >
              <Text variant="label" color="rust">
                {t('post.reply')}
              </Text>
            </Pressable>
          )}
          {c.author_id !== me && (
            <Pressable
              onPress={() => setReporting(c.id)}
              accessibilityRole="button"
              hitSlop={10}
              style={styles.textButton}
            >
              <Text variant="label" color="muted">
                {t('report.action')}
              </Text>
            </Pressable>
          )}
          {(c.author_id === me || canModerate) && (
            <Pressable
              onPress={() => setToDelete(c.id)}
              accessibilityRole="button"
              hitSlop={10}
              style={styles.textButton}
            >
              <Text variant="label" color="muted">
                {t('post.delete')}
              </Text>
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );

  return (
    <View style={styles.section}>
      <Text variant="label" color="rust" accessibilityRole="header">
        {t('post.comments')}
      </Text>
      <Card>
        {comments.isPending ? (
          <ActivityIndicator color={colors.navy} />
        ) : topLevel.length === 0 ? (
          <Text variant="body" color="muted">
            {t('post.noComments')}
          </Text>
        ) : (
          topLevel.map((c) => (
            <View key={c.id} style={styles.thread}>
              {renderComment(c, false)}
              {replies(c.id).map((r) => renderComment(r, true))}
            </View>
          ))
        )}
      </Card>

      <ConfirmDialog
        visible={!!toDelete}
        title={t('post.deleteCommentTitle')}
        confirmLabel={t('post.delete')}
        cancelLabel={t('common.cancel')}
        destructive
        loading={remove.isPending}
        onCancel={() => setToDelete(null)}
        onConfirm={() =>
          toDelete && remove.mutate(toDelete, { onSuccess: () => setToDelete(null) })
        }
      />
      <ReportDialog
        target={reporting ? { type: 'comment', id: reporting } : null}
        onClose={() => setReporting(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  commentHead: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  commentName: { flexShrink: 1 },
  flex: { flex: 1 },
  stack: { gap: space[5] },
  section: { gap: space[3] },
  thread: { gap: space[3] },
  comment: { flexDirection: 'row', gap: space[3] },
  reply: { marginLeft: space[6] + space[2] },
  commentBody: { flex: 1, gap: 2 },
  commentActions: { flexDirection: 'row', gap: space[4] },
  textButton: { minHeight: 32, justifyContent: 'center' },
  composer: { gap: space[2] },
  composerRow: { flexDirection: 'row', alignItems: 'flex-end', gap: space[1] },
  composerInput: { minHeight: 48, maxHeight: 140, paddingTop: space[3] },
  replying: { flexDirection: 'row', alignItems: 'center' },
});
