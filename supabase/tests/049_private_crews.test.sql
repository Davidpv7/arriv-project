-- Private crews: findable, content for members only; join by request (approved by the
-- owner or an admin) or by invite.
begin;
create extension if not exists pgtap with schema extensions;

select plan(24);

-- Owner (O), admin (A), member (M), requester (R), outsider (X), M's connection (I)
insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('fb000000-0000-0000-0000-00000000000a', 'po@test.dev', '{"display_name":"Prv Owner"}', 'authenticated', 'authenticated'),
  ('fb000000-0000-0000-0000-00000000000b', 'pa@test.dev', '{"display_name":"Prv Admin"}', 'authenticated', 'authenticated'),
  ('fb000000-0000-0000-0000-00000000000c', 'pm@test.dev', '{"display_name":"Prv Member"}', 'authenticated', 'authenticated'),
  ('fb000000-0000-0000-0000-00000000000d', 'pr@test.dev', '{"display_name":"Prv Requester"}', 'authenticated', 'authenticated'),
  ('fb000000-0000-0000-0000-00000000000e', 'px@test.dev', '{"display_name":"Prv Outsider"}', 'authenticated', 'authenticated'),
  ('fb000000-0000-0000-0000-00000000000f', 'pi@test.dev', '{"display_name":"Prv Invitee"}', 'authenticated', 'authenticated');
insert into public.connections (requester_id, addressee_id, status) values
  ('fb000000-0000-0000-0000-00000000000c', 'fb000000-0000-0000-0000-00000000000f', 'accepted');

-- A public crew with A and M on board, A made admin, a post by M; then O makes it private
set local role authenticated;
set local request.jwt.claims to '{"sub":"fb000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into public.communities (id, name, kind, created_by) values
  ('fc000000-0000-0000-0000-000000000001', 'Quiet Crew', 'interest', 'fb000000-0000-0000-0000-00000000000a');
set local request.jwt.claims to '{"sub":"fb000000-0000-0000-0000-00000000000b","role":"authenticated"}';
insert into public.community_members (community_id, user_id) values ('fc000000-0000-0000-0000-000000000001', 'fb000000-0000-0000-0000-00000000000b');
set local request.jwt.claims to '{"sub":"fb000000-0000-0000-0000-00000000000c","role":"authenticated"}';
insert into public.community_members (community_id, user_id) values ('fc000000-0000-0000-0000-000000000001', 'fb000000-0000-0000-0000-00000000000c');
insert into public.posts (author_id, community_id, body) values
  ('fb000000-0000-0000-0000-00000000000c', 'fc000000-0000-0000-0000-000000000001', 'Members only');
set local request.jwt.claims to '{"sub":"fb000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select public.set_community_role('fc000000-0000-0000-0000-000000000001', 'fb000000-0000-0000-0000-00000000000b', 'moderator');

-- Who switches privacy
set local request.jwt.claims to '{"sub":"fb000000-0000-0000-0000-00000000000c","role":"authenticated"}';
with u as (update public.communities set is_private = true where id = 'fc000000-0000-0000-0000-000000000001' returning 1)
select is(count(*)::int, 0, 'a member cannot make a crew private') from u;
set local request.jwt.claims to '{"sub":"fb000000-0000-0000-0000-00000000000a","role":"authenticated"}';
with u as (update public.communities set is_private = true where id = 'fc000000-0000-0000-0000-000000000001' returning 1)
select is(count(*)::int, 1, 'the owner can make a crew private') from u;
select lives_ok($$ insert into public.communities (name, kind, created_by, is_private)
  values ('Born Private', 'interest', 'fb000000-0000-0000-0000-00000000000a', true) $$,
  'a crew can be created private');

-- Outside: findable, but nothing inside
set local request.jwt.claims to '{"sub":"fb000000-0000-0000-0000-00000000000d","role":"authenticated"}';
select is((select name || ':' || member_count from public.communities where id = 'fc000000-0000-0000-0000-000000000001'),
  'Quiet Crew:3', 'a private crew is findable (name and member count)');
select is_empty($$ select 1 from public.posts where community_id = 'fc000000-0000-0000-0000-000000000001' $$,
  'outsiders cannot read a private crew''s posts');
select is_empty($$ select 1 from public.community_members where community_id = 'fc000000-0000-0000-0000-000000000001' $$,
  'outsiders cannot see a private crew''s members');
select throws_ok($$ insert into public.community_members (community_id, user_id)
  values ('fc000000-0000-0000-0000-000000000001', 'fb000000-0000-0000-0000-00000000000d') $$,
  '42501', null, 'outsiders cannot join a private crew directly');

-- Asking to join
select lives_ok($$ insert into public.community_join_requests (community_id, user_id)
  values ('fc000000-0000-0000-0000-000000000001', 'fb000000-0000-0000-0000-00000000000d') $$,
  'an outsider can ask to join');
select throws_ok($$ insert into public.community_join_requests (community_id, user_id)
  values ('fc000000-0000-0000-0000-000000000001', 'fb000000-0000-0000-0000-00000000000e') $$,
  '42501', null, 'nobody can ask on someone else''s behalf');
set local request.jwt.claims to '{"sub":"fb000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select throws_ok($$ insert into public.community_join_requests (community_id, user_id)
  values ('fc000000-0000-0000-0000-000000000001', 'fb000000-0000-0000-0000-00000000000c') $$,
  '42501', null, 'members cannot ask to join');
select is_empty($$ select 1 from public.community_join_requests $$,
  'plain members cannot see join requests');
select throws_ok($$ select public.respond_to_join_request('fc000000-0000-0000-0000-000000000001', 'fb000000-0000-0000-0000-00000000000d', true) $$,
  '42501', null, 'plain members cannot approve requests');
set local request.jwt.claims to '{"sub":"fb000000-0000-0000-0000-00000000000e","role":"authenticated"}';
select is_empty($$ select 1 from public.community_join_requests $$,
  'other outsiders cannot see someone''s request');

-- The owner and admin hear about it; the admin approves
reset role;
select is((select count(*)::int from public.notifications
  where type = 'community_join_request' and actor_id = 'fb000000-0000-0000-0000-00000000000d'),
  2, 'the owner and the admin are told about the request');
set local role authenticated;
set local request.jwt.claims to '{"sub":"fb000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select lives_ok($$ select public.respond_to_join_request('fc000000-0000-0000-0000-000000000001', 'fb000000-0000-0000-0000-00000000000d', true) $$,
  'an admin approves a request');
set local request.jwt.claims to '{"sub":"fb000000-0000-0000-0000-00000000000d","role":"authenticated"}';
select isnt_empty($$ select 1 from public.posts where community_id = 'fc000000-0000-0000-0000-000000000001' $$,
  'once approved, the new member reads the posts');
select is((select type from public.notifications where user_id = 'fb000000-0000-0000-0000-00000000000d'),
  'community_request_accepted', 'the new member is told they''re in');
select is_empty($$ select 1 from public.community_join_requests $$, 'approving uses up the request');

-- Declining and withdrawing
set local request.jwt.claims to '{"sub":"fb000000-0000-0000-0000-00000000000e","role":"authenticated"}';
insert into public.community_join_requests (community_id, user_id) values ('fc000000-0000-0000-0000-000000000001', 'fb000000-0000-0000-0000-00000000000e');
set local request.jwt.claims to '{"sub":"fb000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select public.respond_to_join_request('fc000000-0000-0000-0000-000000000001', 'fb000000-0000-0000-0000-00000000000e', false);
select is_empty($$ select 1 from public.community_members
  where community_id = 'fc000000-0000-0000-0000-000000000001' and user_id = 'fb000000-0000-0000-0000-00000000000e' $$,
  'a declined request does not join the crew');
set local request.jwt.claims to '{"sub":"fb000000-0000-0000-0000-00000000000e","role":"authenticated"}';
insert into public.community_join_requests (community_id, user_id) values ('fc000000-0000-0000-0000-000000000001', 'fb000000-0000-0000-0000-00000000000e');
with d as (delete from public.community_join_requests where user_id = 'fb000000-0000-0000-0000-00000000000e' returning 1)
select is(count(*)::int, 1, 'the person asking can withdraw') from d;

-- An invite skips the request
set local request.jwt.claims to '{"sub":"fb000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select public.invite_to_community('fc000000-0000-0000-0000-000000000001', array['fb000000-0000-0000-0000-00000000000f']::uuid[]);
set local request.jwt.claims to '{"sub":"fb000000-0000-0000-0000-00000000000f","role":"authenticated"}';
select lives_ok($$ select public.respond_to_community_invite('fc000000-0000-0000-0000-000000000001', true) $$,
  'an invitee accepts into a private crew');
select isnt_empty($$ select 1 from public.community_members
  where community_id = 'fc000000-0000-0000-0000-000000000001' and user_id = 'fb000000-0000-0000-0000-00000000000f' $$,
  'an invite gets you in without a request');

-- Going public again clears pending requests
set local request.jwt.claims to '{"sub":"fb000000-0000-0000-0000-00000000000e","role":"authenticated"}';
insert into public.community_join_requests (community_id, user_id) values ('fc000000-0000-0000-0000-000000000001', 'fb000000-0000-0000-0000-00000000000e');
set local request.jwt.claims to '{"sub":"fb000000-0000-0000-0000-00000000000a","role":"authenticated"}';
update public.communities set is_private = false where id = 'fc000000-0000-0000-0000-000000000001';
select is_empty($$ select 1 from public.community_join_requests $$,
  'making a crew public clears its pending requests');
set local request.jwt.claims to '{"sub":"fb000000-0000-0000-0000-00000000000e","role":"authenticated"}';
select lives_ok($$ insert into public.community_members (community_id, user_id)
  values ('fc000000-0000-0000-0000-000000000001', 'fb000000-0000-0000-0000-00000000000e') $$,
  'once public, anyone can join again');

select * from finish();
rollback;
