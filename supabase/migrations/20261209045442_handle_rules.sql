-- Handles (decided 9 Dec 2026): picked during onboarding, changeable later at most
-- once every 30 days, always unique (the unique citext column already guarantees that).
--
-- - Changes before onboarding is finished are free and don't start the clock.
-- - A few handles are reserved so nobody can pose as Arriv staff.
-- - handle_available() lets the app say "available" / "taken" while someone types.
--   It's a security definer so a handle hidden by a block still counts as taken.

alter table public.profiles add column handle_changed_at timestamptz;
-- No update grant on handle_changed_at: only the trigger below sets it.

create function private.is_reserved_handle(candidate text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select lower(candidate) = any (array[
    'admin', 'administrator', 'arriv', 'arrivapp', 'arrivsocial', 'arriv_team', 'arrivteam',
    'support', 'help', 'helpdesk', 'mod', 'mods', 'moderator', 'moderators', 'official',
    'staff', 'team', 'root', 'system', 'security', 'safety', 'legal', 'privacy', 'abuse',
    'homeaffairs', 'home_affairs', 'immigration', 'visa', 'visas', 'everyone', 'null',
    'undefined', 'me', 'settings', 'profile', 'edit', 'new'
  ]);
$$;

create function private.profiles_handle_rules()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.handle is not distinct from old.handle then
    -- Same handle (citext: case doesn't count). Keep the clock as it was.
    new.handle_changed_at := old.handle_changed_at;
    return new;
  end if;

  -- The service role and the database owner (support fixes) skip the rules.
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  if private.is_reserved_handle(new.handle::text) then
    raise exception 'handle_reserved' using errcode = 'P0001';
  end if;

  if old.onboarded_at is null then
    -- Still onboarding: free, and the clock doesn't start.
    new.handle_changed_at := old.handle_changed_at;
    return new;
  end if;

  if old.handle_changed_at is not null and old.handle_changed_at > now() - interval '30 days' then
    raise exception 'handle_cooldown' using errcode = 'P0001';
  end if;

  new.handle_changed_at := now();
  return new;
end;
$$;

create trigger profiles_handle_rules
  before update of handle on public.profiles
  for each row execute function private.profiles_handle_rules();

-- Is this handle free for me? Format, reserved words, and nobody else has it.
create function public.handle_available(candidate text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select candidate ~ '^[a-z0-9_]{3,20}$'
    and not private.is_reserved_handle(candidate)
    and not exists (
      select 1 from public.profiles
      where handle = candidate::extensions.citext
        and id <> (select auth.uid())
    );
$$;

revoke execute on function public.handle_available(text) from public, anon;
grant execute on function public.handle_available(text) to authenticated;

-- New accounts: the handle made from the name skips reserved words too
-- ("Admin" becomes admin4821, not admin). Same as the Phase 2 version otherwise.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  name text;
  base text;
  candidate text;
begin
  name := left(coalesce(
    nullif(btrim(meta ->> 'display_name'), ''),
    nullif(btrim(meta ->> 'full_name'), ''),
    nullif(btrim(meta ->> 'name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Traveller'
  ), 50);

  base := left(regexp_replace(lower(extensions.unaccent(name)), '[^a-z0-9_]', '', 'g'), 15);
  if char_length(base) < 3 then
    base := 'traveller';
  end if;

  candidate := base;
  while private.is_reserved_handle(candidate)
    or exists (select 1 from public.profiles where handle = candidate::extensions.citext) loop
    candidate := base || (1000 + floor(random() * 9000))::int::text;
  end loop;

  insert into public.profiles (id, handle, display_name)
  values (new.id, candidate, name);

  insert into public.profile_visas (user_id) values (new.id);

  return new;
end;
$$;
