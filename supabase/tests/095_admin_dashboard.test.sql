-- The owner dashboard: admins only, totals only.
begin;
create extension if not exists pgtap with schema extensions;

select plan(14);

insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data, created_at, aud, role) values
  ('fb000000-0000-0000-0000-00000000000a', 'da@test.dev', '{"display_name":"Dash Admin"}', '{"provider":"email"}', now() - interval '40 days', 'authenticated', 'authenticated'),
  ('fb000000-0000-0000-0000-00000000000b', 'db@test.dev', '{"display_name":"Dash Member"}', '{"provider":"google"}', now(), 'authenticated', 'authenticated');
update public.profiles set role = 'admin' where id = 'fb000000-0000-0000-0000-00000000000a';
create temp table before_reviewer as
  select (select count(*) from private.counted_members()) as n;
insert into auth.users (id, email, raw_user_meta_data, created_at, aud, role) values
  ('fb000000-0000-0000-0000-00000000000c', 'review@arrivsocial.com', '{"display_name":"Reviewer"}', now(), 'authenticated', 'authenticated');
select is((select count(*) from private.counted_members()), (select n from before_reviewer),
  'the store reviewer is not counted');

-- Active: used now, used 3 days ago, reviewer used now.
delete from auth.sessions;
insert into auth.sessions (id, user_id, created_at, updated_at, refreshed_at) values
  (gen_random_uuid(), 'fb000000-0000-0000-0000-00000000000a', now() - interval '9 days', now(), (now() - interval '3 days') at time zone 'UTC'),
  (gen_random_uuid(), 'fb000000-0000-0000-0000-00000000000b', now(), now(), null),
  (gen_random_uuid(), 'fb000000-0000-0000-0000-00000000000b', now(), now(), null),
  (gen_random_uuid(), 'fb000000-0000-0000-0000-00000000000c', now(), now(), null);
select is(private.active_members_since(now() - interval '1 day'), 1, 'active today: people, not devices, without the reviewer');
select is(private.active_members_since(now() - interval '7 days'), 2, 'active this week uses the last refresh');

-- The daily number never goes down within the day.
delete from private.daily_active_members;
select private.record_daily_active();
delete from auth.sessions;
select private.record_daily_active();
select is((select count(*)::int from private.daily_active_members), 1, 'one row per day');
select is((select members from private.daily_active_members), 1, 'a sign-out does not lower the day''s count');

-- A member
set local role authenticated;
set local request.jwt.claims to '{"sub":"fb000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select throws_ok('select public.get_admin_dashboard()', '42501', 'not_admin', 'a member cannot open the dashboard');
select throws_ok('select * from private.daily_active_members', '42501', null, 'a member cannot read the daily numbers');
select throws_ok('select * from private.counted_members()', '42501', null, 'a member cannot list accounts');
select throws_ok('select private.record_daily_active()', '42501', null, 'a member cannot write the daily numbers');

-- The admin
set local request.jwt.claims to '{"sub":"fb000000-0000-0000-0000-00000000000a","role":"authenticated"}';
create temp table dash as select public.get_admin_dashboard() as d;
select is((select jsonb_array_length(d -> 'signups') from dash), 30, '30 days of sign-ups, with zeros');
select ok((select (d -> 'members' ->> 'google')::int >= 1 from dash), 'counts how people joined');
select ok((select (d #>> '{signups,29,count}')::int >= 1 from dash), 'today is the last day');
select ok((select d::text !~ 'test\.dev|Dash Member|fb000000' from dash), 'no emails, names or ids in the totals');

reset role;
set local role anon;
select throws_ok('select public.get_admin_dashboard()', '42501', null, 'signed-out visitors cannot open it');

select * from finish();
rollback;
