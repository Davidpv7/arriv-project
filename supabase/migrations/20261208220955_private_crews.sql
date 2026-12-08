-- Private crews (decided 9 Dec 2026). A private crew is still findable: anyone signed in
-- sees its name, description, stamp and member count. Its posts, members and chat stay
-- for members (can_read_community already checks is_private; Discover leaves private
-- crews out). People ask to join; the owner or an admin approves or declines. An invite
-- skips the request (respond_to_community_invite joins directly).

-- ---------------------------------------------------------------------------
-- Communities: findable when private; creators and admins choose privacy.
-- ---------------------------------------------------------------------------
drop policy "communities: read" on public.communities;
create policy "communities: read"
  on public.communities for select to authenticated
  using (true);

drop policy "communities: anyone creates (public only in v1)" on public.communities;
create policy "communities: anyone creates"
  on public.communities for insert to authenticated
  with check (created_by = (select auth.uid()));

grant insert (is_private), update (is_private) on public.communities to authenticated;

-- ---------------------------------------------------------------------------
-- Join requests
-- ---------------------------------------------------------------------------
create table public.community_join_requests (
  community_id uuid not null references public.communities (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (community_id, user_id)
);

create index community_join_requests_user_idx on public.community_join_requests (user_id);

revoke all on public.community_join_requests from anon, authenticated;
grant select, delete on public.community_join_requests to authenticated;
grant insert (community_id, user_id) on public.community_join_requests to authenticated;
grant select, insert, update, delete on public.community_join_requests to service_role;

alter table public.community_join_requests enable row level security;

-- The person asking sees their request; the crew's owner and admins see all of them.
create policy "community_join_requests: requester and crew admins read"
  on public.community_join_requests for select to authenticated
  using (user_id = (select auth.uid()) or private.is_community_mod(community_id));

-- Ask for yourself, for a private crew you're not in. (Blocks: the request notification
-- skips anyone in a block with the person asking, as every notification does.)
create policy "community_join_requests: ask to join a private crew"
  on public.community_join_requests for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.communities c where c.id = community_id and c.is_private)
    and not private.is_community_member(community_id)
  );

-- The person withdraws; the owner or an admin declines.
create policy "community_join_requests: withdraw or decline"
  on public.community_join_requests for delete to authenticated
  using (user_id = (select auth.uid()) or private.is_community_mod(community_id));

-- Owner or admin approves (joins them) or declines.
create function public.respond_to_join_request(p_community uuid, p_user uuid, p_accept boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.communities;
begin
  if not private.is_community_mod(p_community) then
    raise exception 'Only the crew''s owner or admins can answer requests' using errcode = '42501';
  end if;
  delete from public.community_join_requests
  where community_id = p_community and user_id = p_user;
  if not found then
    raise exception 'Request not found' using errcode = 'P0002';
  end if;
  if p_accept then
    insert into public.community_members (community_id, user_id)
    values (p_community, p_user)
    on conflict (community_id, user_id) do nothing;
    select * into c from public.communities where id = p_community;
    perform private.notify(p_user, 'community_request_accepted', (select auth.uid()), 'community',
      c.id::text, c.name, 'community_invites',
      'You''re in! ' || c.name || ' accepted your request', '', '/community/' || c.slug);
  end if;
end;
$$;

revoke all on function public.respond_to_join_request(uuid, uuid, boolean) from public, anon;
grant execute on function public.respond_to_join_request(uuid, uuid, boolean) to authenticated;

-- Joining any other way (an invite) clears the request.
create or replace function private.community_members_clear_invite()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.community_invites
  where community_id = new.community_id and invitee_id = new.user_id;
  delete from public.community_join_requests
  where community_id = new.community_id and user_id = new.user_id;
  return null;
end;
$$;

-- Making a crew public again: pending requests go (those people can just join).
create function private.communities_clear_requests()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.is_private and not new.is_private then
    delete from public.community_join_requests where community_id = new.id;
  end if;
  return null;
end;
$$;

create trigger communities_clear_requests
  after update of is_private on public.communities
  for each row execute function private.communities_clear_requests();

-- ---------------------------------------------------------------------------
-- Notifications: "Mateo asked to join X" (owner and admins, "New crew members" push
-- setting) and "You're in! X accepted your request" ("Crew invites" setting).
-- ---------------------------------------------------------------------------
alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in (
  'message', 'comment', 'reply', 'like', 'connection_request', 'connection_accepted',
  'community_join', 'community_invite', 'community_join_request', 'community_request_accepted',
  'milestone_reminder'
));

create function private.community_join_requests_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.communities;
  admin_id uuid;
begin
  select * into c from public.communities where id = new.community_id;
  for admin_id in
    select user_id from public.community_members
    where community_id = new.community_id and role in ('owner', 'moderator')
  loop
    perform private.notify(admin_id, 'community_join_request', new.user_id, 'community',
      c.id::text, c.name, 'community_joins',
      private.display_name(new.user_id) || ' asked to join ' || c.name, '',
      '/community/' || c.slug || '/requests');
  end loop;
  return null;
end;
$$;

create trigger community_join_requests_notify
  after insert on public.community_join_requests
  for each row execute function private.community_join_requests_notify();
