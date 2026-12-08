-- Crew invites (decided 9 Dec 2026). Any member invites their connections; the invitee
-- accepts (joins) or declines, like group chat invites. Inviting sends a notification
-- and a push ("crew invites" push setting). Joining on your own clears the invite.
-- Private crews (next migration) will let an invite skip the join request:
-- respond_to_community_invite inserts the membership itself, past the join policy.

create table public.community_invites (
  community_id uuid not null references public.communities (id) on delete cascade,
  invitee_id uuid not null references public.profiles (id) on delete cascade,
  invited_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (community_id, invitee_id)
);

create index community_invites_invitee_idx on public.community_invites (invitee_id);

-- ---------------------------------------------------------------------------
-- Privileges: read and delete (decline/cancel); invites are only created by the RPC.
-- ---------------------------------------------------------------------------
revoke all on public.community_invites from anon, authenticated;
grant select, delete on public.community_invites to authenticated;
grant select, insert, update, delete on public.community_invites to service_role;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.community_invites enable row level security;

-- The invitee sees their invites; the crew's members see who's been invited.
create policy "community_invites: invitee and crew members read"
  on public.community_invites for select to authenticated
  using (invitee_id = (select auth.uid()) or private.is_community_member(community_id));

-- The invitee declines; the inviter or a crew admin cancels.
create policy "community_invites: decline or cancel"
  on public.community_invites for delete to authenticated
  using (
    invitee_id = (select auth.uid())
    or invited_by = (select auth.uid())
    or private.is_community_mod(community_id)
  );

-- ---------------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------------

-- A member invites some of their connections. Skips anyone who isn't a connection,
-- is already on board or invited, or is in a block with the inviter.
-- Up to 50 people per call. Returns how many were invited.
create function public.invite_to_community(p_community uuid, p_user_ids uuid[])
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
    and not exists (select 1 from public.community_members m
                    where m.community_id = p_community and m.user_id = p.id)
    and not exists (select 1 from public.community_invites i
                    where i.community_id = p_community and i.invitee_id = p.id);

  insert into public.community_invites (community_id, invitee_id, invited_by)
  select p_community, unnest(invitees), me;
  return cardinality(invitees);
end;
$$;

-- Accept: join the crew. Decline: the invite goes away.
create function public.respond_to_community_invite(p_community uuid, p_accept boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  delete from public.community_invites
  where community_id = p_community and invitee_id = me;
  if not found then
    raise exception 'Invite not found' using errcode = 'P0002';
  end if;
  if p_accept then
    insert into public.community_members (community_id, user_id)
    values (p_community, me)
    on conflict (community_id, user_id) do nothing;
  end if;
end;
$$;

revoke all on function public.invite_to_community(uuid, uuid[]) from public, anon;
revoke all on function public.respond_to_community_invite(uuid, boolean) from public, anon;
grant execute on function public.invite_to_community(uuid, uuid[]) to authenticated;
grant execute on function public.respond_to_community_invite(uuid, boolean) to authenticated;

-- Joining on your own (public crews) clears a pending invite.
create function private.community_members_clear_invite()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.community_invites
  where community_id = new.community_id and invitee_id = new.user_id;
  return null;
end;
$$;

create trigger community_members_clear_invite
  after insert on public.community_members
  for each row execute function private.community_members_clear_invite();

-- ---------------------------------------------------------------------------
-- Notification: "Ana invited you to Sydney Newcomers", with its own push setting.
-- ---------------------------------------------------------------------------
alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in (
  'message', 'comment', 'reply', 'like', 'connection_request', 'connection_accepted',
  'community_join', 'community_invite', 'milestone_reminder'
));

alter table public.notification_settings
  add column community_invites boolean not null default true;

create or replace function private.wants_push(p_user uuid, p_kind text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select case p_kind
      when 'messages' then s.messages
      when 'comments' then s.comments
      when 'likes' then s.likes
      when 'connections' then s.connections
      when 'community_joins' then s.community_joins
      when 'community_invites' then s.community_invites
      when 'reminders' then s.reminders
    end
    from public.notification_settings s where s.user_id = p_user
  ), true);
$$;

create function private.community_invites_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.communities;
begin
  select * into c from public.communities where id = new.community_id;
  perform private.notify(new.invitee_id, 'community_invite', new.invited_by, 'community',
    c.id::text, c.name, 'community_invites',
    private.display_name(new.invited_by) || ' invited you to ' || c.name, '',
    '/community/' || c.slug);
  return null;
end;
$$;

create trigger community_invites_notify
  after insert on public.community_invites
  for each row execute function private.community_invites_notify();
