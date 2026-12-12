-- Browse communities by type (decided 12 Dec 2026): the Communities tab shows each type
-- with its number of crews, cities inside City, and crews trending this week.
-- Read-only and counts only: no new tables, and nobody's activity or membership is revealed.

-- Trending looks at the last 7 days of chat messages.
create index messages_created_idx on public.messages (created_at) where deleted_at is null;

-- Crews per type and per place. Cities are typed freely, so "sydney " and "Sydney" count
-- as one place, shown with its most common spelling. Every crew is findable (private ones
-- too), so these are the same counts anyone could add up from the list.
create function public.community_counts()
returns table (kind public.community_kind, city text, crews integer)
language sql
stable
security invoker
set search_path = ''
as $$
  select c.kind, mode() within group (order by btrim(c.city)), count(*)::int
  from public.communities c
  group by c.kind, lower(btrim(c.city));
$$;

-- Crews with the most people talking in the last 7 days, most first: different people who
-- wrote a post, a comment or a crew chat message (each person counts once, however much
-- they write, so one busy account can't push a crew up). Public crews only, deleted posts,
-- comments and messages don't count, and a crew needs at least 3 people talking.
-- Security definer because crew chats are readable by members only; it returns only a
-- number per crew, never who wrote or what.
create function public.trending_communities(
  p_kind public.community_kind default null,
  p_city text default null,
  p_limit integer default 3
)
returns table (community_id uuid, active_people integer)
language sql
stable
security definer
set search_path = ''
as $$
  with since as (select now() - interval '7 days' as at),
  crews as (
    select c.id
    from public.communities c
    where not c.is_private
      and (p_kind is null or c.kind = p_kind)
      and (p_city is null or lower(btrim(c.city)) = lower(btrim(p_city)))
  ),
  talk as (
    select p.community_id, p.author_id as person
    from public.posts p, since
    where p.deleted_at is null and p.created_at >= since.at
    union
    select p.community_id, cm.author_id
    from public.comments cm
    join public.posts p on p.id = cm.post_id
    cross join since
    where cm.deleted_at is null and p.deleted_at is null and cm.created_at >= since.at
    union
    select v.community_id, m.sender_id
    from public.messages m
    join public.conversations v on v.id = m.conversation_id and v.kind = 'community'
    cross join since
    where m.deleted_at is null and m.sender_id is not null and m.created_at >= since.at
  )
  select t.community_id, count(distinct t.person)::int
  from talk t
  join crews on crews.id = t.community_id
  group by t.community_id
  having count(distinct t.person) >= 3
  order by count(distinct t.person) desc, t.community_id
  limit least(greatest(p_limit, 1), 20);
$$;

revoke all on function public.community_counts() from public, anon;
revoke all on function public.trending_communities(public.community_kind, text, integer) from public, anon;
grant execute on function public.community_counts() to authenticated, service_role;
grant execute on function public.trending_communities(public.community_kind, text, integer)
  to authenticated, service_role;
