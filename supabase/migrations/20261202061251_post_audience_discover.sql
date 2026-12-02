-- Who sees a profile post, and a Discover feed of everyone's public posts (2 Dec 2026).
--
-- Profile posts (no community) choose an audience: everyone, or connections only.
-- Before this, any signed-in person could read any profile post, but people wrote them
-- expecting only connections to see them in a feed. So existing profile posts become
-- connections-only; new ones default to everyone. Community posts follow the crew
-- (public crews: anyone; private crews: members), as before.

create type public.post_audience as enum ('everyone', 'connections');

alter table public.posts
  add column audience public.post_audience not null default 'everyone';

update public.posts set audience = 'connections' where community_id is null;

-- The audience choice only exists for profile posts.
alter table public.posts
  add constraint posts_audience_profile_only check (community_id is null or audience = 'everyone');

grant insert (audience) on public.posts to authenticated;

-- Reading: connections-only profile posts are for the author and their connections.
-- Comments, likes, photos (table and storage) and both feeds check readability through
-- this policy, so they follow it too.
drop policy "posts: read" on public.posts;
create policy "posts: read"
  on public.posts for select to authenticated
  using (
    deleted_at is null
    and not private.is_blocked((select auth.uid()), author_id)
    and case
      when community_id is null then
        audience = 'everyone'
        or author_id = (select auth.uid())
        or private.are_connected((select auth.uid()), author_id)
      else private.can_read_community(community_id)
    end
  );

-- Discover: everyone's public profile posts and posts in public crews, newest first.
-- Security invoker, so the read policy above (and blocks) still apply.
create function public.get_discover_feed(p_cursor timestamptz default null, p_limit integer default 20)
returns setof public.posts
language sql
stable
security invoker
set search_path = ''
as $$
  select p.*
  from public.posts p
  where p.deleted_at is null
    and (p_cursor is null or p.created_at < p_cursor)
    and (
      (p.community_id is null and p.audience = 'everyone')
      or exists (
        select 1 from public.communities c where c.id = p.community_id and not c.is_private
      )
    )
  order by p.created_at desc
  limit least(greatest(p_limit, 1), 50);
$$;

revoke all on function public.get_discover_feed(timestamptz, integer) from public, anon;
grant execute on function public.get_discover_feed(timestamptz, integer) to authenticated, service_role;
