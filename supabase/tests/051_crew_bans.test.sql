-- Crew bans: removed and kept out (join, request, invite), until an admin lifts the ban.
begin;
create extension if not exists pgtap with schema extensions;

select plan(20);

-- Owner (O), admin (A), second admin (A2), member (M), troublemaker (T, M's connection)
insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('fd000000-0000-0000-0000-00000000000a', 'bo@test.dev', '{"display_name":"Ban Owner"}', 'authenticated', 'authenticated'),
  ('fd000000-0000-0000-0000-00000000000b', 'ba@test.dev', '{"display_name":"Ban Admin"}', 'authenticated', 'authenticated'),
  ('fd000000-0000-0000-0000-00000000000c', 'b2@test.dev', '{"display_name":"Ban Admin Two"}', 'authenticated', 'authenticated'),
  ('fd000000-0000-0000-0000-00000000000d', 'bm@test.dev', '{"display_name":"Ban Member"}', 'authenticated', 'authenticated'),
  ('fd000000-0000-0000-0000-00000000000e', 'bt@test.dev', '{"display_name":"Ban Trouble"}', 'authenticated', 'authenticated');
insert into public.connections (requester_id, addressee_id, status) values
  ('fd000000-0000-0000-0000-00000000000d', 'fd000000-0000-0000-0000-00000000000e', 'accepted');

set local role authenticated;
set local request.jwt.claims to '{"sub":"fd000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into public.communities (id, name, kind, created_by) values
  ('fe000000-0000-0000-0000-000000000001', 'Ban Crew', 'interest', 'fd000000-0000-0000-0000-00000000000a');
set local request.jwt.claims to '{"sub":"fd000000-0000-0000-0000-00000000000b","role":"authenticated"}';
insert into public.community_members (community_id, user_id) values ('fe000000-0000-0000-0000-000000000001', 'fd000000-0000-0000-0000-00000000000b');
set local request.jwt.claims to '{"sub":"fd000000-0000-0000-0000-00000000000c","role":"authenticated"}';
insert into public.community_members (community_id, user_id) values ('fe000000-0000-0000-0000-000000000001', 'fd000000-0000-0000-0000-00000000000c');
set local request.jwt.claims to '{"sub":"fd000000-0000-0000-0000-00000000000d","role":"authenticated"}';
insert into public.community_members (community_id, user_id) values ('fe000000-0000-0000-0000-000000000001', 'fd000000-0000-0000-0000-00000000000d');
set local request.jwt.claims to '{"sub":"fd000000-0000-0000-0000-00000000000e","role":"authenticated"}';
insert into public.community_members (community_id, user_id) values ('fe000000-0000-0000-0000-000000000001', 'fd000000-0000-0000-0000-00000000000e');
set local request.jwt.claims to '{"sub":"fd000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select public.set_community_role('fe000000-0000-0000-0000-000000000001', 'fd000000-0000-0000-0000-00000000000b', 'moderator');
select public.set_community_role('fe000000-0000-0000-0000-000000000001', 'fd000000-0000-0000-0000-00000000000c', 'moderator');

-- Who can ban whom
set local request.jwt.claims to '{"sub":"fd000000-0000-0000-0000-00000000000d","role":"authenticated"}';
select throws_ok($$ select public.ban_from_community('fe000000-0000-0000-0000-000000000001', 'fd000000-0000-0000-0000-00000000000e') $$,
  '42501', null, 'a member cannot ban');
set local request.jwt.claims to '{"sub":"fd000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select throws_ok($$ select public.ban_from_community('fe000000-0000-0000-0000-000000000001', 'fd000000-0000-0000-0000-00000000000c') $$,
  '42501', null, 'an admin cannot ban another admin');
select throws_ok($$ select public.ban_from_community('fe000000-0000-0000-0000-000000000001', 'fd000000-0000-0000-0000-00000000000a') $$,
  '42501', null, 'nobody can ban the owner');
select lives_ok($$ select public.ban_from_community('fe000000-0000-0000-0000-000000000001', 'fd000000-0000-0000-0000-00000000000e') $$,
  'an admin bans a member');
select is_empty($$ select 1 from public.community_members
  where community_id = 'fe000000-0000-0000-0000-000000000001' and user_id = 'fd000000-0000-0000-0000-00000000000e' $$,
  'the banned member is removed');
select is_empty($$ select 1 from public.conversation_members m join public.conversations c on c.id = m.conversation_id
  where c.community_id = 'fe000000-0000-0000-0000-000000000001' and m.user_id = 'fd000000-0000-0000-0000-00000000000e' $$,
  'and leaves the crew chat');

-- Who sees bans
set local request.jwt.claims to '{"sub":"fd000000-0000-0000-0000-00000000000d","role":"authenticated"}';
select is_empty($$ select 1 from public.community_bans $$, 'plain members cannot see the banned list');
set local request.jwt.claims to '{"sub":"fd000000-0000-0000-0000-00000000000e","role":"authenticated"}';
select is((select count(*)::int from public.community_bans), 1, 'the banned person sees their own ban');
with d as (delete from public.community_bans returning 1)
select is(count(*)::int, 0, 'the banned person cannot lift their own ban') from d;

-- Every way back in is closed
select throws_ok($$ insert into public.community_members (community_id, user_id)
  values ('fe000000-0000-0000-0000-000000000001', 'fd000000-0000-0000-0000-00000000000e') $$,
  '42501', null, 'a banned person cannot rejoin a public crew');
set local request.jwt.claims to '{"sub":"fd000000-0000-0000-0000-00000000000d","role":"authenticated"}';
select is(public.invite_to_community('fe000000-0000-0000-0000-000000000001', array['fd000000-0000-0000-0000-00000000000e']::uuid[]),
  0, 'a banned person is skipped when inviting');
set local request.jwt.claims to '{"sub":"fd000000-0000-0000-0000-00000000000a","role":"authenticated"}';
update public.communities set is_private = true where id = 'fe000000-0000-0000-0000-000000000001';
set local request.jwt.claims to '{"sub":"fd000000-0000-0000-0000-00000000000e","role":"authenticated"}';
select throws_ok($$ insert into public.community_join_requests (community_id, user_id)
  values ('fe000000-0000-0000-0000-000000000001', 'fd000000-0000-0000-0000-00000000000e') $$,
  '42501', null, 'a banned person cannot ask to join a private crew');
reset role;
-- Even a security-definer path (an invite made before the ban, accepted after) is refused
insert into public.community_invites (community_id, invitee_id) values ('fe000000-0000-0000-0000-000000000001', 'fd000000-0000-0000-0000-00000000000e');
set local role authenticated;
set local request.jwt.claims to '{"sub":"fd000000-0000-0000-0000-00000000000e","role":"authenticated"}';
select throws_ok($$ select public.respond_to_community_invite('fe000000-0000-0000-0000-000000000001', true) $$,
  '42501', null, 'a banned person cannot get in through an old invite');

-- The owner bans an admin; nobody bans themselves
set local request.jwt.claims to '{"sub":"fd000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select lives_ok($$ select public.ban_from_community('fe000000-0000-0000-0000-000000000001', 'fd000000-0000-0000-0000-00000000000c') $$,
  'the owner can ban an admin');
select throws_ok($$ select public.ban_from_community('fe000000-0000-0000-0000-000000000001', 'fd000000-0000-0000-0000-00000000000a') $$,
  '22023', null, 'nobody bans themselves');
select is((select count(*)::int from public.community_bans), 2, 'the owner sees the banned list');

-- Lifting a ban lets them back in
set local request.jwt.claims to '{"sub":"fd000000-0000-0000-0000-00000000000b","role":"authenticated"}';
with d as (delete from public.community_bans where user_id = 'fd000000-0000-0000-0000-00000000000e' returning 1)
select is(count(*)::int, 1, 'an admin lifts a ban') from d;
set local request.jwt.claims to '{"sub":"fd000000-0000-0000-0000-00000000000a","role":"authenticated"}';
update public.communities set is_private = false where id = 'fe000000-0000-0000-0000-000000000001';
set local request.jwt.claims to '{"sub":"fd000000-0000-0000-0000-00000000000e","role":"authenticated"}';
select lives_ok($$ insert into public.community_members (community_id, user_id)
  values ('fe000000-0000-0000-0000-000000000001', 'fd000000-0000-0000-0000-00000000000e') $$,
  'once the ban is lifted, they can join again');

-- Bans can't be written directly
select throws_ok($$ insert into public.community_bans (community_id, user_id)
  values ('fe000000-0000-0000-0000-000000000001', 'fd000000-0000-0000-0000-00000000000d') $$,
  '42501', null, 'bans are only made through ban_from_community');
reset role;
select ok(has_table_privilege('service_role', 'public.community_bans', 'delete'),
  'the server role can clean up bans (account deletion)');

select * from finish();
rollback;
