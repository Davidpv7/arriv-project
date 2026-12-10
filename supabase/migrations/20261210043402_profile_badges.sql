-- Profile badges (decided 10 Dec 2026). Given by Arriv only.
--   founder:          the person who runs Arriv; set by hand with the service role.
--   founding_member:  everyone who joins before payments start. It's the default, so every
--                     existing profile gets it now and new ones on sign-up. When payments
--                     start, a migration changes the default to '{}'.
-- "Verified" for lawyers and agents is NOT one of these: it will come from the register check.
create type public.profile_badge as enum ('founder', 'founding_member');

alter table public.profiles
  add column badges public.profile_badge[] not null default '{founding_member}';

comment on column public.profiles.badges is
  'Given by Arriv only. Never add this column to the update grant for authenticated.';

-- No new grants: people can read it with the rest of the profile, and profiles has
-- column-level update grants, so nobody can write it from the app.

-- One founder at most.
create unique index profiles_one_founder on public.profiles ((true))
  where 'founder' = any (badges);
