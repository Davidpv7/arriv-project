import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useUserId } from '@/features/auth/session';
import { supabase } from '@/lib/supabase';
import type { Tables, TablesInsert } from '@/types/database';

import type { BrowseSort, CommunityCount, CommunityKind } from './browse';

export type Community = Tables<'communities'>;
export type MemberRole = Tables<'community_members'>['role'];

export type CommunityFilter = 'all' | 'near' | 'mine' | 'joined';

export const communityKeys = {
  all: ['communities'] as const,
  list: (search: string, filter: CommunityFilter, me: string) =>
    ['communities', 'list', search.trim().toLowerCase(), filter, me] as const,
  bySlug: (slug: string) => ['communities', 'slug', slug.toLowerCase()] as const,
  memberships: (me: string) => ['communities', 'memberships', me] as const,
  suggested: (me: string) => ['communities', 'suggested', me] as const,
};

/** My memberships: community id → role. */
export function useMyMemberships() {
  const me = useUserId();
  return useQuery({
    queryKey: communityKeys.memberships(me),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('community_members')
        .select('community_id, role')
        .eq('user_id', me);
      if (error) throw error;
      return new Map(data.map((m) => [m.community_id, m.role]));
    },
  });
}

/** Departures board: search by name, filter by my city / crews I run (owner or admin) / joined. */
export function useCommunities(
  search: string,
  filter: CommunityFilter,
  context: { city: string | null; ownedIds: string[]; joinedIds: string[] },
  enabled = true,
) {
  const me = useUserId();
  return useQuery({
    enabled,
    queryKey: [
      ...communityKeys.list(search, filter, me),
      context.city,
      context.ownedIds.length,
      context.joinedIds.length,
    ],
    queryFn: async (): Promise<Community[]> => {
      let query = supabase
        .from('communities')
        .select('*')
        .order('member_count', { ascending: false })
        .order('name')
        .limit(50);
      const q = search.trim();
      if (q) query = query.ilike('name', `%${q.replace(/[%_]/g, '')}%`);
      if (filter === 'near') {
        query = context.city
          ? query.or(`city.ilike.${context.city},city.is.null`)
          : query.is('city', null);
      }
      if (filter === 'mine') {
        if (context.ownedIds.length === 0) return [];
        query = query.in('id', context.ownedIds);
      }
      if (filter === 'joined') {
        if (context.joinedIds.length === 0) return [];
        query = query.in('id', context.joinedIds);
      }
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });
}

/** Crews per type and place (the browse tiles and the City page). */
export function useCommunityCounts() {
  return useQuery({
    queryKey: [...communityKeys.all, 'counts'],
    queryFn: async (): Promise<CommunityCount[]> => {
      const { data, error } = await supabase.rpc('community_counts');
      if (error) throw error;
      return data;
    },
  });
}

export type TrendingCommunity = Community & { activePeople: number };

/**
 * Public crews with the most people talking (posts, comments, crew chat) in the last 7 days,
 * at least 3, most first.
 */
export function useTrendingCommunities(
  scope: { kind?: CommunityKind; city?: string | null },
  limit: number,
) {
  return useQuery({
    queryKey: [...communityKeys.all, 'trending', scope.kind ?? null, scope.city ?? null, limit],
    queryFn: async (): Promise<TrendingCommunity[]> => {
      const { data: ranked, error } = await supabase.rpc('trending_communities', {
        p_kind: scope.kind,
        p_city: scope.city ?? undefined,
        p_limit: limit,
      });
      if (error) throw error;
      if (ranked.length === 0) return [];
      const { data: crews, error: crewsError } = await supabase
        .from('communities')
        .select('*')
        .in(
          'id',
          ranked.map((r) => r.community_id),
        );
      if (crewsError) throw crewsError;
      const byId = new Map(crews.map((c) => [c.id, c]));
      return ranked.flatMap((r) => {
        const crew = byId.get(r.community_id);
        return crew ? [{ ...crew, activePeople: r.active_people }] : [];
      });
    },
  });
}

/**
 * One type of crew (optionally in one place), or every crew in one place (`kind` left
 * out). Sorted by members, newest or name; `limit` grows with "Show more".
 */
export function useBrowseCommunities(options: {
  kind?: CommunityKind;
  city?: string | null;
  search?: string;
  sort: BrowseSort;
  limit: number;
  enabled?: boolean;
}) {
  const { kind, city, search = '', sort, limit, enabled = true } = options;
  return useQuery({
    queryKey: [
      ...communityKeys.all,
      'browse',
      kind ?? null,
      city?.trim().toLowerCase() ?? null,
      search.trim().toLowerCase(),
      sort,
      limit,
    ],
    enabled,
    placeholderData: (previous) => previous, // "Show more" keeps the list on screen
    queryFn: async (): Promise<Community[]> => {
      let query = supabase.from('communities').select('*');
      if (kind) query = query.eq('kind', kind);
      if (city) query = query.ilike('city', likeExact(city));
      const q = search.trim();
      if (q) query = query.ilike('name', `%${q.replace(/[%_\\]/g, '')}%`);
      if (sort === 'members') query = query.order('member_count', { ascending: false });
      if (sort === 'newest') query = query.order('created_at', { ascending: false });
      const { data, error } = await query.order('name').limit(limit);
      if (error) throw error;
      return data;
    },
  });
}

/** A case-insensitive exact match for `ilike` (cities are typed freely). */
function likeExact(text: string) {
  return text.trim().replace(/[%_\\]/g, (ch) => `\\${ch}`);
}

export function useCommunity(slug: string) {
  return useQuery({
    queryKey: communityKeys.bySlug(slug),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('communities')
        .select('*')
        .eq('slug', slug.toLowerCase())
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export function useSuggestedCommunities() {
  const me = useUserId();
  return useQuery({
    queryKey: communityKeys.suggested(me),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('suggest_communities', { p_limit: 8 });
      if (error) throw error;
      return data;
    },
  });
}

function useInvalidateCommunities() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: communityKeys.all });
    void queryClient.invalidateQueries({ queryKey: ['feed'] });
    void queryClient.invalidateQueries({ queryKey: ['chat'] }); // community chat rooms follow membership
  };
}

export function useJoinCommunity() {
  const me = useUserId();
  const invalidate = useInvalidateCommunities();
  return useMutation({
    mutationFn: async (communityId: string) => {
      const { error } = await supabase
        .from('community_members')
        .insert({ community_id: communityId, user_id: me });
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

export function useLeaveCommunity() {
  const me = useUserId();
  const invalidate = useInvalidateCommunities();
  return useMutation({
    mutationFn: async (communityId: string) => {
      const { error } = await supabase
        .from('community_members')
        .delete()
        .eq('community_id', communityId)
        .eq('user_id', me);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

export type NewCommunity = Pick<
  TablesInsert<'communities'>,
  | 'name'
  | 'description'
  | 'kind'
  | 'city'
  | 'language'
  | 'visa_subclass'
  | 'tags'
  | 'stamp_color'
  | 'stamp_code'
  | 'is_private'
>;

/** Anyone can create a community (decided 25 Nov 2026); the creator becomes owner. */
export function useCreateCommunity() {
  const me = useUserId();
  const invalidate = useInvalidateCommunities();
  return useMutation({
    mutationFn: async (input: NewCommunity) => {
      const { data, error } = await supabase
        .from('communities')
        .insert({ ...input, created_by: me })
        .select('slug')
        .single();
      if (error) throw error;
      return data.slug;
    },
    onSuccess: invalidate,
  });
}

export type JoinedCommunity = Pick<
  Community,
  | 'id'
  | 'name'
  | 'slug'
  | 'stamp_color'
  | 'kind'
  | 'city'
  | 'language'
  | 'visa_subclass'
  | 'stamp_code'
>;

/** Crews I've joined (composer destinations, profile "Crews"). */
export function useJoinedCommunities(userId?: string) {
  const me = useUserId();
  const who = userId ?? me;
  return useQuery({
    queryKey: [...communityKeys.all, 'joined', who],
    queryFn: async (): Promise<JoinedCommunity[]> => {
      const { data, error } = await supabase
        .from('community_members')
        .select(
          'joined_at, community:communities(id, name, slug, stamp_color, kind, city, language, visa_subclass, stamp_code)',
        )
        .eq('user_id', who)
        .order('joined_at', { ascending: false });
      if (error) throw error;
      return data.flatMap((m) => (m.community ? [m.community] : []));
    },
  });
}

// ---------------------------------------------------------------------------
// Ownership (before deleting an account: hand over or delete each owned crew)
// ---------------------------------------------------------------------------

export type OwnedCommunity = Pick<Community, 'id' | 'slug' | 'name' | 'member_count'>;

/** Communities I currently own. */
export function useOwnedCommunities() {
  const me = useUserId();
  return useQuery({
    queryKey: ['communities', 'owned', me],
    queryFn: async (): Promise<OwnedCommunity[]> => {
      const { data, error } = await supabase
        .from('community_members')
        .select('community:communities(id, slug, name, member_count)')
        .eq('user_id', me)
        .eq('role', 'owner');
      if (error) throw error;
      return data.flatMap((r) => (r.community ? [r.community] : []));
    },
  });
}

export type CommunityMember = {
  user_id: string;
  role: MemberRole;
  profile: Pick<Tables<'profiles'>, 'id' | 'handle' | 'display_name'> | null;
};

/** Other members of a community (who it could be handed to). Blocked people are hidden by RLS. */
export function useOtherMembers(communityId: string | null) {
  const me = useUserId();
  return useQuery({
    queryKey: ['communities', 'members', communityId ?? ''],
    enabled: !!communityId,
    queryFn: async (): Promise<CommunityMember[]> => {
      const { data, error } = await supabase
        .from('community_members')
        .select(
          'user_id, role, profile:profiles!community_members_user_id_fkey(id, handle, display_name)',
        )
        .eq('community_id', communityId ?? '')
        .neq('user_id', me)
        .order('joined_at')
        .limit(100);
      if (error) throw error;
      return data.filter((m) => m.profile);
    },
  });
}

export type CrewMember = {
  user_id: string;
  role: MemberRole;
  profile: Pick<Tables<'profiles'>, 'id' | 'handle' | 'display_name' | 'avatar_path' | 'city'>;
};

const CREW_MEMBERS_MAX = 500;

/**
 * Everyone on board a crew: owner, then moderators, then members by when they joined.
 * Blocked people (either way) come back without a profile (RLS) and are left out.
 */
export function useCrewMembers(communityId: string | undefined) {
  return useQuery({
    queryKey: ['communities', 'crew-members', communityId ?? ''],
    enabled: !!communityId,
    queryFn: async (): Promise<CrewMember[]> => {
      const { data, error } = await supabase
        .from('community_members')
        .select(
          'user_id, role, profile:profiles!community_members_user_id_fkey(id, handle, display_name, avatar_path, city)',
        )
        .eq('community_id', communityId ?? '')
        .order('role')
        .order('joined_at')
        .limit(CREW_MEMBERS_MAX);
      if (error) throw error;
      return data.flatMap((m) => (m.profile ? [{ ...m, profile: m.profile }] : []));
    },
  });
}

/** Hand a community to another member; I stay on as a moderator. */
export function useTransferOwnership() {
  const invalidate = useInvalidateCommunities();
  return useMutation({
    mutationFn: async ({ communityId, newOwner }: { communityId: string; newOwner: string }) => {
      const { error } = await supabase.rpc('transfer_community_ownership', {
        p_community: communityId,
        p_new_owner: newOwner,
      });
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

/** Delete a community I own (its posts and chat room go with it). */
export function useDeleteCommunity() {
  const invalidate = useInvalidateCommunities();
  return useMutation({
    mutationFn: async (communityId: string) => {
      const { data, error } = await supabase
        .from('communities')
        .delete()
        .eq('id', communityId)
        .select('id');
      if (error) throw error;
      if (data.length === 0) throw new Error('Community not deleted');
    },
    onSuccess: invalidate,
  });
}

// ---------------------------------------------------------------------------
// Admins (decided 9 Dec 2026): "Admin" in the app is the 'moderator' role. The owner
// chooses admins; admins and the owner edit the crew, delete posts and remove members.
// ---------------------------------------------------------------------------

export const isCrewAdmin = (role: MemberRole | undefined) =>
  role === 'owner' || role === 'moderator';

/** Owner only: make a member an admin ('moderator'), or an admin a member again. */
export function useSetCommunityRole() {
  const invalidate = useInvalidateCommunities();
  return useMutation({
    mutationFn: async (input: {
      communityId: string;
      userId: string;
      role: Exclude<MemberRole, 'owner'>;
    }) => {
      const { error } = await supabase.rpc('set_community_role', {
        p_community: input.communityId,
        p_user: input.userId,
        p_role: input.role,
      });
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

/** Remove someone from a crew: admins remove members, the owner also removes admins. */
export function useRemoveMember() {
  const invalidate = useInvalidateCommunities();
  return useMutation({
    mutationFn: async ({ communityId, userId }: { communityId: string; userId: string }) => {
      const { data, error } = await supabase
        .from('community_members')
        .delete()
        .eq('community_id', communityId)
        .eq('user_id', userId)
        .select('user_id');
      if (error) throw error;
      if (data.length === 0) throw new Error('Member not removed');
    },
    onSuccess: invalidate,
  });
}

export type CommunityEdit = Pick<
  Community,
  'name' | 'description' | 'city' | 'stamp_color' | 'stamp_code' | 'is_private'
>;

/** Owner and admins edit a crew's details. The link (slug) stays the same. */
export function useUpdateCommunity() {
  const invalidate = useInvalidateCommunities();
  return useMutation({
    mutationFn: async ({ id, ...edit }: CommunityEdit & { id: string }) => {
      const { data, error } = await supabase
        .from('communities')
        .update(edit)
        .eq('id', id)
        .select('id');
      if (error) throw error;
      if (data.length === 0) throw new Error('Community not updated');
    },
    onSuccess: invalidate,
  });
}

// ---------------------------------------------------------------------------
// Invites (decided 9 Dec 2026): members invite their connections; the invitee
// accepts (joins) or declines. Inviting sends a notification.
// ---------------------------------------------------------------------------

/** Who has a pending invite to a crew (members can see them). */
export function useCommunityInvites(communityId: string | undefined) {
  return useQuery({
    queryKey: ['communities', 'invites', communityId ?? ''],
    enabled: !!communityId,
    queryFn: async (): Promise<string[]> => {
      const { data, error } = await supabase
        .from('community_invites')
        .select('invitee_id')
        .eq('community_id', communityId ?? '');
      if (error) throw error;
      return data.map((i) => i.invitee_id);
    },
  });
}

export type MyCommunityInvite = {
  inviter: Pick<Tables<'profiles'>, 'display_name' | 'handle'> | null;
};

/** My pending invite to a crew, if I have one (null otherwise). */
export function useMyCommunityInvite(communityId: string | undefined) {
  const me = useUserId();
  return useQuery({
    queryKey: ['communities', 'my-invite', communityId ?? '', me],
    enabled: !!communityId,
    queryFn: async (): Promise<MyCommunityInvite | null> => {
      const { data, error } = await supabase
        .from('community_invites')
        .select('inviter:profiles!community_invites_invited_by_fkey(display_name, handle)')
        .eq('community_id', communityId ?? '')
        .eq('invitee_id', me)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

/** Invite some of my connections to a crew. Resolves to how many were invited. */
export function useInviteToCommunity(communityId: string) {
  const invalidate = useInvalidateCommunities();
  return useMutation({
    mutationFn: async (userIds: string[]) => {
      const { data, error } = await supabase.rpc('invite_to_community', {
        p_community: communityId,
        p_user_ids: userIds,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: invalidate,
  });
}

/** Accept (join the crew) or decline an invite. */
export function useRespondToCommunityInvite() {
  const invalidate = useInvalidateCommunities();
  return useMutation({
    mutationFn: async ({ communityId, accept }: { communityId: string; accept: boolean }) => {
      const { error } = await supabase.rpc('respond_to_community_invite', {
        p_community: communityId,
        p_accept: accept,
      });
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

// ---------------------------------------------------------------------------
// Private crews (decided 9 Dec 2026): findable, but posts, members and chat are for
// members. People ask to join; the owner or an admin approves. An invite skips this.
// ---------------------------------------------------------------------------

/** Whether I've asked to join a crew and am waiting. */
export function useMyJoinRequest(communityId: string | undefined) {
  const me = useUserId();
  return useQuery({
    queryKey: ['communities', 'my-request', communityId ?? '', me],
    enabled: !!communityId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('community_join_requests')
        .select('created_at')
        .eq('community_id', communityId ?? '')
        .eq('user_id', me)
        .maybeSingle();
      if (error) throw error;
      return !!data;
    },
  });
}

/** Ask to join a private crew. */
export function useRequestToJoin() {
  const me = useUserId();
  const invalidate = useInvalidateCommunities();
  return useMutation({
    mutationFn: async (communityId: string) => {
      const { error } = await supabase
        .from('community_join_requests')
        .insert({ community_id: communityId, user_id: me });
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

/** Withdraw my request to join. */
export function useWithdrawJoinRequest() {
  const me = useUserId();
  const invalidate = useInvalidateCommunities();
  return useMutation({
    mutationFn: async (communityId: string) => {
      const { error } = await supabase
        .from('community_join_requests')
        .delete()
        .eq('community_id', communityId)
        .eq('user_id', me);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

export type JoinRequest = {
  user_id: string;
  created_at: string;
  profile: Pick<Tables<'profiles'>, 'id' | 'handle' | 'display_name' | 'avatar_path' | 'city'>;
};

/**
 * Pending requests to join a crew (owner and admins see them; others get none).
 * People in a block either way come back without a profile (RLS) and are left out.
 */
export function useJoinRequests(communityId: string | undefined) {
  return useQuery({
    queryKey: ['communities', 'requests', communityId ?? ''],
    enabled: !!communityId,
    queryFn: async (): Promise<JoinRequest[]> => {
      const { data, error } = await supabase
        .from('community_join_requests')
        .select(
          'user_id, created_at, profile:profiles!community_join_requests_user_id_fkey(id, handle, display_name, avatar_path, city)',
        )
        .eq('community_id', communityId ?? '')
        .order('created_at')
        .limit(200);
      if (error) throw error;
      return data.flatMap((r) => (r.profile ? [{ ...r, profile: r.profile }] : []));
    },
  });
}

/** Owner or admin: approve (they join) or decline a request. */
export function useRespondToJoinRequest() {
  const invalidate = useInvalidateCommunities();
  return useMutation({
    mutationFn: async (input: { communityId: string; userId: string; accept: boolean }) => {
      const { error } = await supabase.rpc('respond_to_join_request', {
        p_community: input.communityId,
        p_user: input.userId,
        p_accept: input.accept,
      });
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

// ---------------------------------------------------------------------------
// Bans (decided 9 Dec 2026): removed and kept out (no join, request or invite) until
// an admin lifts the ban. Admins ban members; the owner also bans admins.
// ---------------------------------------------------------------------------

/** Remove someone and keep them out. */
export function useBanFromCommunity() {
  const invalidate = useInvalidateCommunities();
  return useMutation({
    mutationFn: async ({ communityId, userId }: { communityId: string; userId: string }) => {
      const { error } = await supabase.rpc('ban_from_community', {
        p_community: communityId,
        p_user: userId,
      });
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

export type CrewBan = {
  user_id: string;
  profile: Pick<Tables<'profiles'>, 'id' | 'handle' | 'display_name' | 'avatar_path' | 'city'>;
};

/** A crew's banned list (owner and admins; empty for everyone else). */
export function useCommunityBans(communityId: string | undefined) {
  return useQuery({
    queryKey: ['communities', 'bans', communityId ?? ''],
    enabled: !!communityId,
    queryFn: async (): Promise<CrewBan[]> => {
      const { data, error } = await supabase
        .from('community_bans')
        .select(
          'user_id, profile:profiles!community_bans_user_id_fkey(id, handle, display_name, avatar_path, city)',
        )
        .eq('community_id', communityId ?? '')
        .order('created_at', { ascending: false })
        .limit(200);
      if (error) throw error;
      return data.flatMap((b) => (b.profile ? [{ ...b, profile: b.profile }] : []));
    },
  });
}

/** Whether I'm banned from a crew. */
export function useMyBan(communityId: string | undefined) {
  const me = useUserId();
  return useQuery({
    queryKey: ['communities', 'my-ban', communityId ?? '', me],
    enabled: !!communityId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('community_bans')
        .select('created_at')
        .eq('community_id', communityId ?? '')
        .eq('user_id', me)
        .maybeSingle();
      if (error) throw error;
      return !!data;
    },
  });
}

/** Owner or admin: lift a ban (they can join again). */
export function useLiftBan() {
  const invalidate = useInvalidateCommunities();
  return useMutation({
    mutationFn: async ({ communityId, userId }: { communityId: string; userId: string }) => {
      const { data, error } = await supabase
        .from('community_bans')
        .delete()
        .eq('community_id', communityId)
        .eq('user_id', userId)
        .select('user_id');
      if (error) throw error;
      if (data.length === 0) throw new Error('Ban not lifted');
    },
    onSuccess: invalidate,
  });
}
