-- Crew bans (decided 9 Dec 2026). "Remove from crew" lets someone come back; "Ban from
-- crew" removes them and keeps them out: no joining, no join requests, no invites (and
-- no accepting an old one). Same rules as removing: admins ban members, the owner also
-- bans admins; nobody bans the owner. Admins lift bans from the Banned list.
-- A banned person can still see a public crew (anyone signed in can); they just can't
-- be in it.

create table public.community_bans (
  community_id uuid not null references public.communities (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  banned_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (community_id, user_id)
);

create index community_bans_user_idx on public.community_bans (user_id);

revoke all on public.community_bans from anon, authenticated;
grant select, delete on public.community_bans to authenticated;
grant select, insert, update, delete on public.community_bans to service_role;

alter table public.community_bans enable row level security;

-- The crew's owner and admins see the list; a banned person sees their own ban (so the
-- app can say they can't join).
create policy "community_bans: crew admins and the banned person read"
  on public.community_bans for select to authenticated
  using (user_id = (select auth.uid()) or private.is_community_mod(community_id));

-- Owner and admins lift bans.
create policy "community_bans: crew admins lift"
  on public.community_bans for delete to authenticated
  using (private.is_community_mod(community_id));

create function private.is_banned_from(c uuid, u uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.community_bans where community_id = c and user_id = u);
$$;

grant execute on function private.is_banned_from(uuid, uuid) to authenticated;

-- Ban: remove them (and their pending invite or request) and keep them out.
create function public.ban_from_community(p_community uuid, p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  their_role public.member_role;
begin
  if not private.is_community_mod(p_community) then
    raise exception 'Only the crew''s owner or admins can ban' using errcode = '42501';
  end if;
  if p_user is null or p_user = me then
    raise exception 'Pick someone else' using errcode = '22023';
  end if;
  select role into their_role from public.community_members
  where community_id = p_community and user_id = p_user;
  if their_role = 'owner'
     or (their_role = 'moderator' and not private.is_community_owner(p_community)) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  insert into public.community_bans (community_id, user_id, banned_by)
  values (p_community, p_user, me)
  on conflict (community_id, user_id) do nothing;
  delete from public.community_members where community_id = p_community and user_id = p_user;
  delete from public.community_invites where community_id = p_community and invitee_id = p_user;
  delete from public.community_join_requests where community_id = p_community and user_id = p_user;
end;
$$;

revoke all on function public.ban_from_community(uuid, uuid) from public, anon;
grant execute on function public.ban_from_community(uuid, uuid) to authenticated;

-- Every way in checks the ban, including the security-definer ones (accepting an
-- invite, an approved request).
create function private.community_members_check_ban()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.is_banned_from(new.community_id, new.user_id) then
    raise exception 'You can''t join this crew' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger community_members_check_ban
  before insert on public.community_members
  for each row execute function private.community_members_check_ban();

-- No asking to join while banned.
drop policy "community_join_requests: ask to join a private crew" on public.community_join_requests;
create policy "community_join_requests: ask to join a private crew"
  on public.community_join_requests for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.communities c where c.id = community_id and c.is_private)
    and not private.is_community_member(community_id)
    and not private.is_banned_from(community_id, (select auth.uid()))
  );

-- No invites for banned people: skipped like anyone already on board.
create or replace function public.invite_to_community(p_community uuid, p_user_ids uuid[])
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  invitees uuid[];
begin
  if not private.is_community_member(p_community) then
    raise exception 'Join the crew to invite people' using errcode = '42501';
  end if;
  if cardinality(coalesce(p_user_ids, '{}')) > 50 then
    raise exception 'Invite up to 50 people at a time' using errcode = '22023';
  end if;

  select coalesce(array_agg(distinct p.id), '{}') into invitees
  from public.profiles p
  where p.id = any (coalesce(p_user_ids, '{}'))
    and p.id <> me
    and private.are_connected(me, p.id)
    and not private.is_blocked(me, p.id)
    and not private.is_banned_from(p_community, p.id)
    and not exists (select 1 from public.community_members m
                    where m.community_id = p_community and m.user_id = p.id)
    and not exists (select 1 from public.community_invites i
                    where i.community_id = p_community and i.invitee_id = p.id);

  insert into public.community_invites (community_id, invitee_id, invited_by)
  select p_community, unnest(invitees), me;
  return cardinality(invitees);
end;
$$;
