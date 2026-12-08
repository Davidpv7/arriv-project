-- People not in Australia yet: a planned (future) arrival date, no city, and a visa stage
-- that follows the visa's who-can-see-it setting.
begin;
create extension if not exists pgtap with schema extensions;

select plan(7);

-- Planner (P), connection (C), stranger (S)
insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('ff000000-0000-0000-0000-00000000000a', 'pp@test.dev', '{"display_name":"Pre Planner"}', 'authenticated', 'authenticated'),
  ('ff000000-0000-0000-0000-00000000000b', 'pc@test.dev', '{"display_name":"Pre Connection"}', 'authenticated', 'authenticated'),
  ('ff000000-0000-0000-0000-00000000000c', 'ps@test.dev', '{"display_name":"Pre Stranger"}', 'authenticated', 'authenticated');
insert into public.connections (requester_id, addressee_id, status) values
  ('ff000000-0000-0000-0000-00000000000a', 'ff000000-0000-0000-0000-00000000000b', 'accepted');

set local role authenticated;
set local request.jwt.claims to '{"sub":"ff000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select lives_ok($$ update public.profiles
  set arrived_on = (current_date + 90), city = null, onboarded_at = now()
  where id = 'ff000000-0000-0000-0000-00000000000a' $$,
  'someone not here yet saves a planned arrival date and no city');
select lives_ok($$ update public.profile_visas
  set visa_subclass = '500', status = 'applied', visibility = 'connections'
  where user_id = 'ff000000-0000-0000-0000-00000000000a' $$,
  'they save the visa they applied for');
select is((select status::text from public.profile_visas where user_id = 'ff000000-0000-0000-0000-00000000000a'),
  'applied', 'the visa stage is saved');
select throws_ok($$ update public.profile_visas set status = 'bogus' where user_id = 'ff000000-0000-0000-0000-00000000000a' $$,
  '22P02', null, 'only granted, applied or planning are accepted');

-- Someone else can't change it, and only people allowed to see the visa see the stage
set local request.jwt.claims to '{"sub":"ff000000-0000-0000-0000-00000000000c","role":"authenticated"}';
with u as (update public.profile_visas set status = 'planning'
  where user_id = 'ff000000-0000-0000-0000-00000000000a' returning 1)
select is(count(*)::int, 0, 'nobody else can change someone''s visa stage') from u;
select is_empty($$ select status from public.profile_visas where user_id = 'ff000000-0000-0000-0000-00000000000a' $$,
  'a stranger cannot see a connections-only visa stage');
set local request.jwt.claims to '{"sub":"ff000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is((select status::text from public.profile_visas where user_id = 'ff000000-0000-0000-0000-00000000000a'),
  'applied', 'a connection sees the visa stage');

select * from finish();
rollback;
