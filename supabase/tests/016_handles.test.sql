-- Handles: unique, picked during onboarding for free, then changeable once every 30 days.
begin;
create extension if not exists pgtap with schema extensions;

select plan(17);

-- A and B are new (not onboarded yet). "Admin" tests the reserved words at sign-up.
insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('fe000000-0000-0000-0000-00000000000a', 'ha@test.dev', '{"display_name":"Handle Alpha"}', 'authenticated', 'authenticated'),
  ('fe000000-0000-0000-0000-00000000000b', 'hb@test.dev', '{"display_name":"Handle Bravo"}', 'authenticated', 'authenticated'),
  ('fe000000-0000-0000-0000-00000000000c', 'hc@test.dev', '{"display_name":"Admin"}', 'authenticated', 'authenticated');

select isnt((select handle::text from public.profiles where id = 'fe000000-0000-0000-0000-00000000000c'),
  'admin', 'a new account never gets a reserved handle from its name');

set local role authenticated;
set local request.jwt.claims to '{"sub":"fe000000-0000-0000-0000-00000000000a","role":"authenticated"}';

-- Availability
select ok(public.handle_available('alpha_new'), 'a free handle is available');
select ok(public.handle_available('handlealpha'), 'my own handle counts as available to me');
select ok(not public.handle_available('handlebravo'), 'someone else''s handle is taken');
select ok(not public.handle_available('support'), 'a reserved handle is not available');
select ok(not public.handle_available('No Spaces!'), 'a badly formed handle is not available');

-- During onboarding: free changes, no clock
select lives_ok($$ update public.profiles set handle = 'alpha_one' where id = 'fe000000-0000-0000-0000-00000000000a' $$,
  'a new member picks a handle during onboarding');
select lives_ok($$ update public.profiles set handle = 'alpha_two' where id = 'fe000000-0000-0000-0000-00000000000a' $$,
  'and can change their mind before finishing');
update public.profiles set onboarded_at = now() where id = 'fe000000-0000-0000-0000-00000000000a';
select is((select handle_changed_at from public.profiles where id = 'fe000000-0000-0000-0000-00000000000a'),
  null, 'onboarding changes don''t start the 30-day clock');

-- After onboarding: one change, then wait 30 days
select lives_ok($$ update public.profiles set handle = 'alpha_three' where id = 'fe000000-0000-0000-0000-00000000000a' $$,
  'an onboarded member can change their handle');
select throws_ok($$ update public.profiles set handle = 'alpha_four' where id = 'fe000000-0000-0000-0000-00000000000a' $$,
  'P0001', 'handle_cooldown', 'a second change within 30 days is refused');
select lives_ok($$ update public.profiles set bio = 'Still me' where id = 'fe000000-0000-0000-0000-00000000000a' $$,
  'other profile fields still save during the 30 days');
select throws_ok($$ update public.profiles set handle_changed_at = null where id = 'fe000000-0000-0000-0000-00000000000a' $$,
  '42501', null, 'nobody can reset the clock themselves');

-- B: unique and reserved
set local request.jwt.claims to '{"sub":"fe000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select throws_ok($$ update public.profiles set handle = 'alpha_three' where id = 'fe000000-0000-0000-0000-00000000000b' $$,
  '23505', null, 'a handle already in use is refused');
select throws_ok($$ update public.profiles set handle = 'arriv' where id = 'fe000000-0000-0000-0000-00000000000b' $$,
  'P0001', 'handle_reserved', 'a reserved handle is refused');

-- 30 days later A can change again
reset role;
update public.profiles set handle_changed_at = now() - interval '31 days'
  where id = 'fe000000-0000-0000-0000-00000000000a';
set local role authenticated;
set local request.jwt.claims to '{"sub":"fe000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select lives_ok($$ update public.profiles set handle = 'alpha_four' where id = 'fe000000-0000-0000-0000-00000000000a' $$,
  'after 30 days the handle can change again');

reset role;
set local role anon;
select throws_ok($$ select public.handle_available('anything') $$,
  '42501', null, 'signed-out visitors cannot check handles');

select * from finish();
rollback;
