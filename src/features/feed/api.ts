import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';

import { useUserId } from '@/features/auth/session';
import { supabase } from '@/lib/supabase';
import type { Enums, Tables } from '@/types/database';

import { prepareImage, signPostImages, uploadPostImage, type PickedImage } from './images';

const PAGE = 20;

/** One select shape for every post list, so cards render the same everywhere. */
const POST_SELECT = `
  *,
  author:profiles!posts_author_id_fkey(id, handle, display_name, avatar_path, badges),
  community:communities(id, slug, name, stamp_color, kind, city, language, visa_subclass, stamp_code),
  media:post_media(id, storage_path, width, height, position),
  my_like:post_likes(user_id)
` as const;

type PostRow = Tables<'posts'> & {
  author: Pick<
    Tables<'profiles'>,
    'id' | 'handle' | 'display_name' | 'avatar_path' | 'badges'
  > | null;
  community: Pick<
    Tables<'communities'>,
    | 'id'
    | 'slug'
    | 'name'
    | 'stamp_color'
    | 'kind'
    | 'city'
    | 'language'
    | 'visa_subclass'
    | 'stamp_code'
  > | null;
  media: Pick<Tables<'post_media'>, 'id' | 'storage_path' | 'width' | 'height' | 'position'>[];
  my_like: { user_id: string }[];
};

export type FeedPost = Omit<PostRow, 'media' | 'my_like'> & {
  liked: boolean;
  images: { id: string; url: string; width: number | null; height: number | null }[];
};

export type Comment = Tables<'comments'> & {
  author: Pick<
    Tables<'profiles'>,
    'id' | 'handle' | 'display_name' | 'avatar_path' | 'badges'
  > | null;
};

export const feedKeys = {
  following: (me: string) => ['feed', 'home', me] as const,
  discover: (me: string) => ['feed', 'discover', me] as const,
  community: (id: string) => ['feed', 'community', id] as const,
  author: (id: string) => ['feed', 'author', id] as const,
  visa: (subclass: string, occupationCode?: string) =>
    ['feed', 'visa', subclass, ...(occupationCode ? [occupationCode] : [])] as const,
  post: (id: string) => ['feed', 'post', id] as const,
  comments: (postId: string) => ['feed', 'comments', postId] as const,
};

/** Adds signed image URLs and a `liked` flag to raw rows. */
async function hydrate(rows: PostRow[]): Promise<FeedPost[]> {
  const paths = rows.flatMap((r) => r.media.map((m) => m.storage_path));
  const urls = await signPostImages(paths);
  return rows.map(({ media, my_like, ...post }) => ({
    ...post,
    liked: my_like.length > 0,
    images: [...media]
      .sort((a, b) => a.position - b.position)
      .flatMap((m) => {
        const url = urls.get(m.storage_path);
        return url ? [{ id: m.id, url, width: m.width, height: m.height }] : [];
      }),
  }));
}

type Page = { posts: FeedPost[]; nextCursor: string | null };
const nextCursor = (rows: PostRow[]) =>
  rows.length === PAGE ? (rows[rows.length - 1]?.created_at ?? null) : null;

export type FeedTab = 'discover' | 'following';

/**
 * The Home feeds, newest first, 20 at a time.
 * Discover: everyone's public posts and public crews. Following: own posts, joined
 * crews and connections (including their connections-only posts).
 */
export function useFeed(tab: FeedTab) {
  const me = useUserId();
  return useInfiniteQuery({
    queryKey: feedKeys[tab](me),
    initialPageParam: null as string | null,
    getNextPageParam: (last: Page) => last.nextCursor,
    queryFn: async ({ pageParam }): Promise<Page> => {
      const fn = tab === 'discover' ? 'get_discover_feed' : 'get_home_feed';
      const { data, error } = await supabase
        .rpc(fn, { p_cursor: pageParam ?? undefined, p_limit: PAGE })
        .select(POST_SELECT)
        .eq('my_like.user_id', me);
      if (error) throw error;
      const rows = data as unknown as PostRow[];
      return { posts: await hydrate(rows), nextCursor: nextCursor(rows) };
    },
  });
}

/**
 * Reload a Home feed from the newest page only (after scrolling back to the top).
 * A plain refetch reloads every page already scrolled through, one after another.
 */
export function useRefreshFeed() {
  const me = useUserId();
  const queryClient = useQueryClient();
  return (tab: FeedTab) => {
    const key = feedKeys[tab](me);
    queryClient.setQueryData<InfiniteData<Page>>(key, (data) =>
      data ? { pages: data.pages.slice(0, 1), pageParams: data.pageParams.slice(0, 1) } : data,
    );
    void queryClient.refetchQueries({ queryKey: key, exact: true });
  };
}

type PostScope =
  | { communityId: string }
  | { authorId: string }
  | { visaSubclass: string; occupationCode?: string };

/**
 * Posts in one community, by one author, or journey updates sharing a visa stamp
 * of one subclass (only the posts I may read anyway; RLS decides).
 */
export function usePostList(scope: PostScope, options: { enabled?: boolean } = {}) {
  const me = useUserId();
  const key =
    'communityId' in scope
      ? feedKeys.community(scope.communityId)
      : 'authorId' in scope
        ? feedKeys.author(scope.authorId)
        : feedKeys.visa(scope.visaSubclass, scope.occupationCode);
  return useInfiniteQuery({
    queryKey: key,
    enabled: options.enabled ?? true,
    initialPageParam: null as string | null,
    getNextPageParam: (last: Page) => last.nextCursor,
    queryFn: async ({ pageParam }): Promise<Page> => {
      let query = supabase
        .from('posts')
        .select(POST_SELECT)
        .eq('my_like.user_id', me)
        .order('created_at', { ascending: false })
        .limit(PAGE);
      if ('communityId' in scope) query = query.eq('community_id', scope.communityId);
      else if ('authorId' in scope) query = query.eq('author_id', scope.authorId);
      else {
        query = query
          .eq('kind', 'journey_update')
          .eq('stamp->>kind', 'visa')
          .eq('stamp->>visa_subclass', scope.visaSubclass);
        // Only posts whose authors chose to show their occupation carry it.
        if (scope.occupationCode) query = query.eq('stamp->>occupation_code', scope.occupationCode);
      }
      if (pageParam) query = query.lt('created_at', pageParam);
      const { data, error } = await query;
      if (error) throw error;
      const rows = data as unknown as PostRow[];
      return { posts: await hydrate(rows), nextCursor: nextCursor(rows) };
    },
  });
}

export function usePost(id: string) {
  const me = useUserId();
  return useQuery({
    queryKey: feedKeys.post(id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('posts')
        .select(POST_SELECT)
        .eq('id', id)
        .eq('my_like.user_id', me)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const [post] = await hydrate([data as unknown as PostRow]);
      return post ?? null;
    },
  });
}

export function useComments(postId: string) {
  return useQuery({
    queryKey: feedKeys.comments(postId),
    queryFn: async (): Promise<Comment[]> => {
      const { data, error } = await supabase
        .from('comments')
        .select(
          '*, author:profiles!comments_author_id_fkey(id, handle, display_name, avatar_path, badges)',
        )
        .eq('post_id', postId)
        .order('created_at', { ascending: true })
        .limit(200);
      if (error) throw error;
      return data;
    },
  });
}

/** Update one post everywhere it is cached (lists and detail). */
function usePatchPost() {
  const queryClient = useQueryClient();
  return (postId: string, patch: (p: FeedPost) => FeedPost) => {
    queryClient.setQueriesData<InfiniteData<Page>>({ queryKey: ['feed'] }, (data) => {
      if (!data || !('pages' in data)) return data;
      return {
        ...data,
        pages: data.pages.map((pg) => ({
          ...pg,
          posts: pg.posts.map((p) => (p.id === postId ? patch(p) : p)),
        })),
      };
    });
    queryClient.setQueryData<FeedPost | null>(feedKeys.post(postId), (p) => (p ? patch(p) : p));
  };
}

/** Like / unlike with an optimistic update; the database keeps the real count. */
export function useToggleLike() {
  const me = useUserId();
  const patch = usePatchPost();
  return useMutation({
    mutationFn: async ({ postId, liked }: { postId: string; liked: boolean }) => {
      const { error } = liked
        ? await supabase.from('post_likes').delete().eq('post_id', postId).eq('user_id', me)
        : await supabase.from('post_likes').insert({ post_id: postId, user_id: me });
      if (error) throw error;
    },
    onMutate: ({ postId, liked }) =>
      patch(postId, (p) => ({ ...p, liked: !liked, like_count: p.like_count + (liked ? -1 : 1) })),
    onError: (_e, { postId, liked }) =>
      patch(postId, (p) => ({ ...p, liked, like_count: p.like_count + (liked ? 1 : -1) })),
  });
}

export type PostAudience = Enums<'post_audience'>;

export type NewPost = {
  kind: 'post' | 'question' | 'journey_update';
  body: string;
  communityId: string | null;
  /** Profile posts only: who sees it. Crew posts follow the crew. */
  audience: PostAudience;
  images: PickedImage[];
  /** Journey updates only: the done stamp to share (the database copies its face). */
  milestoneId?: string | null;
  /** Journey updates only: show the stamp's occupation on this post. */
  showOccupation?: boolean;
};

/** Creates the post, then strips EXIF/resizes and uploads images under its id. */
export function useCreatePost() {
  const me = useUserId();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      kind,
      body,
      communityId,
      audience,
      images,
      milestoneId,
      showOccupation,
    }: NewPost) => {
      const prepared = await Promise.all(images.map(prepareImage));
      const { data, error } = await supabase
        .from('posts')
        .insert({
          author_id: me,
          community_id: communityId,
          audience: communityId ? 'everyone' : audience,
          kind,
          body: body.trim(),
          milestone_id: kind === 'journey_update' ? (milestoneId ?? null) : null,
          show_occupation: kind === 'journey_update' && !!showOccupation,
        })
        .select('id')
        .single();
      if (error) throw error;
      const postId = data.id;
      try {
        for (const [position, image] of prepared.entries()) {
          const path = await uploadPostImage(postId, image, position);
          const { error: mediaError } = await supabase.from('post_media').insert({
            post_id: postId,
            storage_path: path,
            width: image.width,
            height: image.height,
            position,
          });
          if (mediaError) throw mediaError;
        }
      } catch (uploadError) {
        // Don't leave a half-made post behind.
        await supabase.rpc('delete_post', { p_post: postId });
        throw uploadError;
      }
      return postId;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['feed'] }),
  });
}

export function useDeletePost() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (postId: string) => {
      const { error } = await supabase.rpc('delete_post', { p_post: postId });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['feed'] }),
  });
}

export function useAddComment(postId: string) {
  const me = useUserId();
  const queryClient = useQueryClient();
  const patch = usePatchPost();
  return useMutation({
    mutationFn: async ({ body, parentId }: { body: string; parentId: string | null }) => {
      const { error } = await supabase
        .from('comments')
        .insert({ post_id: postId, author_id: me, parent_id: parentId, body: body.trim() });
      if (error) throw error;
    },
    onSuccess: () => {
      patch(postId, (p) => ({ ...p, comment_count: p.comment_count + 1 }));
      void queryClient.invalidateQueries({ queryKey: feedKeys.comments(postId) });
    },
  });
}

export function useDeleteComment(postId: string) {
  const queryClient = useQueryClient();
  const patch = usePatchPost();
  return useMutation({
    mutationFn: async (commentId: string) => {
      const { error } = await supabase.rpc('delete_comment', { p_comment: commentId });
      if (error) throw error;
    },
    onSuccess: () => {
      patch(postId, (p) => ({ ...p, comment_count: Math.max(p.comment_count - 1, 0) }));
      void queryClient.invalidateQueries({ queryKey: feedKeys.comments(postId) });
    },
  });
}
