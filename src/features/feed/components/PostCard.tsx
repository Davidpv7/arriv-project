import { router } from 'expo-router';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';

import { PhotoGrid, Postcard } from '@/components/ds';
import { parseStamp, stampInk, stampLines } from '@/features/journey/rules';
import { useUserId } from '@/features/auth/session';
import {
  useAcceptConnection,
  useMyConnections,
  useRequestConnection,
} from '@/features/profile/api';
import { initials } from '@/features/profile/format';
import { avatarUrl } from '@/lib/storage';

import { useToggleLike, type FeedPost } from '../api';
import { asStampColor, communityCode, relativeTime } from '../format';

export type PostCardProps = {
  post: FeedPost;
  /** In lists, long posts are cut and the card opens the post. */
  compact?: boolean;
  /** Discover: offer to connect with authors I'm not connected to yet. */
  showConnect?: boolean;
};

/** A post from the database rendered as the DS Postcard. */
export const PostCard = memo(function PostCard({
  post,
  compact = true,
  showConnect = false,
}: PostCardProps) {
  const { t } = useTranslation();
  const like = useToggleLike();
  const author = post.author;
  const connect = useConnectAction(showConnect ? post.author_id : null);
  const where =
    post.community?.name ??
    (post.audience === 'connections' ? t('feed.connectionsPost') : t('feed.profilePost'));
  const openPost = () => router.push(`/post/${post.id}`);
  const stamp = post.kind === 'journey_update' ? parseStamp(post.stamp) : null;

  return (
    <Postcard
      author={{
        name: author?.display_name ?? '',
        initials: initials(author?.display_name ?? '?'),
        avatarUri: avatarUrl(author?.avatar_path),
        avatarFill: 'sky',
        onPress: author ? () => router.push(`/profile/${author.handle}`) : undefined,
        accessibilityLabel: author
          ? t('feed.openAuthor', { name: author.display_name })
          : undefined,
      }}
      action={connect}
      meta={`${where} · ${relativeTime(t, post.created_at)}`}
      community={
        post.community
          ? {
              initials: communityCode(post.community),
              fill: asStampColor(post.community.stamp_color),
              name: post.community.name,
            }
          : undefined
      }
      tag={
        post.kind === 'question'
          ? t('feed.question')
          : stamp
            ? `${t('feed.journeyUpdate')} · ${stamp.title}`
            : undefined
      }
      postmark={
        stamp
          ? {
              lines: stampLines(stamp, t(`journey.kinds.${stamp.kind}`)),
              ink: stampInk(stamp.kind),
            }
          : undefined
      }
      body={post.body}
      bodyLines={compact ? 8 : undefined}
      onPress={compact ? openPost : undefined}
      likes={{
        count: post.like_count,
        label: String(post.like_count),
        liked: post.liked,
        accessibilityLabel: t(post.liked ? 'feed.unlikeA11y' : 'feed.likeA11y', {
          count: post.like_count,
        }),
        onPress: () => like.mutate({ postId: post.id, liked: post.liked }),
      }}
      comments={{
        label: t('feed.comments', { count: post.comment_count }),
        onPress: compact ? openPost : undefined,
      }}
    >
      {post.images.length > 0 && (
        <PhotoGrid
          photos={post.images.map((i) => ({ id: i.id, uri: i.url }))}
          labelFor={(n, total) => t('feed.imageA11y', { n: n + 1, total })}
        />
      )}
    </Postcard>
  );
});

/** Connect / Requested / Accept for a post's author; nothing for me or my connections. */
function useConnectAction(authorId: string | null) {
  const { t } = useTranslation();
  const me = useUserId();
  const mine = useMyConnections();
  const request = useRequestConnection();
  const accept = useAcceptConnection();
  if (!authorId || authorId === me || !mine.data) return undefined;
  const c = mine.data.find((row) => row.person.id === authorId);
  if (c?.status === 'accepted') return undefined;
  if (c?.direction === 'incoming') {
    return { label: t('profile.accept'), onPress: () => accept.mutate(authorId) };
  }
  if (c?.direction === 'outgoing' || request.isPending) {
    return { label: t('profile.requested'), disabled: true };
  }
  return { label: t('profile.connect'), onPress: () => request.mutate(authorId) };
}
