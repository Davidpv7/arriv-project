-- Crew invites: members invite their connections; the invitee accepts or declines.
begin;
create extension if not exists pgtap with schema extensions;

select plan(19);

-- Owner (O), member (M), M's connections I1, I2, I3, stranger (S), outsider (X, connected to I1)
insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('f9000000-0000-0000-0000-00000000000a', 'io@test.dev', '{"display_name":"Inv Owner"}', 'authenticated', 'authenticated'),
  ('f9000000-0000-0000-0000-00000000000b', 'im@test.dev', '{"display_name":"Inv Member"}', 'authenticated', 'authenticated'),
  ('f9000000-0000-0000-0000-000000000001', 'i1@test.dev', '{"display_name":"Inv One"}', 'authenticated', 'authenticated'),
  ('f9000000-0000-0000-0000-000000000002', 'i2@test.dev', '{"display_name":"Inv Two"}', 'authenticated', 'authenticated'),
  ('f9000000-0000-0000-0000-000000000003', 'i3@test.dev', '{"display_name":"Inv Three"}', 'authenticated', 'authenticated'),
  ('f9000000-0000-0000-0000-00000000000c', 'is@test.dev', '{"display_name":"Inv Stranger"}', 'authenticated', 'authenticated'),
  ('f9000000-0000-0000-0000-00000000000d', 'ix@test.dev', '{"display_name":"Inv Outsider"}', 'authenticated', 'authenticated');

insert into public.connections (requester_id, addressee_id, status) values
  ('f9000000-0000-0000-0000-00000000000b', 'f9000000-0000-0000-0000-000000000001', 'accepted'),
  ('f9000000-0000-0000-0000-00000000000b', 'f9000000-0000-0000-0000-000000000002', 'accepted'),
  ('f9000000-0000-0000-0000-00000000000b', 'f9000000-0000-0000-0000-000000000003', 'accepted'),
  ('f9000000-0000-0000-0000-00000000000d', 'f9000000-0000-0000-0000-000000000001', 'accepted');

set local role authenticated;
set local request.jwt.claims to '{"sub":"f9000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into public.communities (id, name, kind, created_by) values
  ('fa000000-0000-0000-0000-000000000001', 'Invite Crew', 'interest', 'f9000000-0000-0000-0000-00000000000a');
set local request.jwt.claims to '{"sub":"f9000000-0000-0000-0000-00000000000b","role":"authenticated"}';
insert into public.community_members (community_id, user_id) values ('fa000000-0000-0000-0000-000000000001', 'f9000000-0000-0000-0000-00000000000b');

-- Only members invite
set local request.jwt.claims to '{"sub":"f9000000-0000-0000-0000-00000000000d","role":"authenticated"}';
select throws_ok($$ select public.invite_to_community('fa000000-0000-0000-0000-000000000001', array['f9000000-0000-0000-0000-000000000001']::uuid[]) $$,
  '42501', null, 'someone outside the crew cannot invite');

-- A member invites connections only, skipping strangers and themselves
set local request.jwt.claims to '{"sub":"f9000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is(public.invite_to_community('fa000000-0000-0000-0000-000000000001', array[
    'f9000000-0000-0000-0000-000000000001', 'f9000000-0000-0000-0000-000000000002',
    'f9000000-0000-0000-0000-00000000000c', 'f9000000-0000-0000-0000-00000000000b']::uuid[]),
  2, 'a member invites their connections (not strangers, not themselves)');
select is(public.invite_to_community('fa000000-0000-0000-0000-000000000001', array['f9000000-0000-0000-0000-000000000001']::uuid[]),
  0, 'someone already invited is skipped');
select throws_ok($$ insert into public.community_invites (community_id, invitee_id)
  values ('fa000000-0000-0000-0000-000000000001', 'f9000000-0000-0000-0000-00000000000c') $$,
  '42501', null, 'invites are only created through invite_to_community');

-- Who can see invites
set local request.jwt.claims to '{"sub":"f9000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select is_empty($$ select 1 from public.community_invites $$,
  'someone outside the crew cannot see its invites');
set local request.jwt.claims to '{"sub":"f9000000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select count(*)::int from public.community_invites), 1, 'the invitee sees their own invite');
select is((select n.type || ':' || n.preview from public.notifications n
  where n.user_id = 'f9000000-0000-0000-0000-000000000001'),
  'community_invite:Invite Crew', 'the invitee gets a crew invite notification');
with d as (delete from public.community_invites
  where invitee_id = 'f9000000-0000-0000-0000-000000000002' returning 1)
select is(count(*)::int, 0, 'an invitee cannot cancel someone else''s invite') from d;

-- Accept and decline
select lives_ok($$ select public.respond_to_community_invite('fa000000-0000-0000-0000-000000000001', true) $$,
  'the invitee accepts');
select isnt_empty($$ select 1 from public.community_members
  where community_id = 'fa000000-0000-0000-0000-000000000001' and user_id = 'f9000000-0000-0000-0000-000000000001' $$,
  'accepting joins the crew');
select is_empty($$ select 1 from public.community_invites where invitee_id = 'f9000000-0000-0000-0000-000000000001' $$,
  'accepting uses up the invite');
select throws_ok($$ select public.respond_to_community_invite('fa000000-0000-0000-0000-000000000001', true) $$,
  'P0002', null, 'an invite cannot be answered twice');
set local request.jwt.claims to '{"sub":"f9000000-0000-0000-0000-000000000002","role":"authenticated"}';
select lives_ok($$ select public.respond_to_community_invite('fa000000-0000-0000-0000-000000000001', false) $$,
  'the invitee declines');
select is_empty($$ select 1 from public.community_members
  where community_id = 'fa000000-0000-0000-0000-000000000001' and user_id = 'f9000000-0000-0000-0000-000000000002' $$,
  'declining does not join the crew');

-- Joining on your own clears the invite
set local request.jwt.claims to '{"sub":"f9000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is(public.invite_to_community('fa000000-0000-0000-0000-000000000001', array[
    'f9000000-0000-0000-0000-000000000002', 'f9000000-0000-0000-0000-000000000003']::uuid[]),
  2, 'a declined person can be invited again');
set local request.jwt.claims to '{"sub":"f9000000-0000-0000-0000-000000000002","role":"authenticated"}';
insert into public.community_members (community_id, user_id) values ('fa000000-0000-0000-0000-000000000001', 'f9000000-0000-0000-0000-000000000002');
select is_empty($$ select 1 from public.community_invites where invitee_id = 'f9000000-0000-0000-0000-000000000002' $$,
  'joining on your own clears the invite');

-- A crew admin (here the owner) cancels an invite
set local request.jwt.claims to '{"sub":"f9000000-0000-0000-0000-00000000000a","role":"authenticated"}';
with d as (delete from public.community_invites
  where community_id = 'fa000000-0000-0000-0000-000000000001' and invitee_id = 'f9000000-0000-0000-0000-000000000003' returning 1)
select is(count(*)::int, 1, 'a crew admin can cancel an invite') from d;

-- Push setting
reset role;
insert into public.notification_settings (user_id, community_invites) values ('f9000000-0000-0000-0000-000000000003', false);
select ok(not private.wants_push('f9000000-0000-0000-0000-000000000003', 'community_invites'),
  'crew invite pushes can be turned off');
select ok(private.wants_push('f9000000-0000-0000-0000-000000000001', 'community_invites'),
  'crew invite pushes are on by default');

select * from finish();
rollback;
