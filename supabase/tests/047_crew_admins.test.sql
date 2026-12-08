-- Crew admins: only the owner chooses them; admins edit, moderate and remove members.
begin;
create extension if not exists pgtap with schema extensions;

select plan(17);

-- Owner (O), two future admins (A, B), member (M), outsider (X)
insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('f6000000-0000-0000-0000-00000000000a', 'ao@test.dev', '{"display_name":"Adm Owner"}', 'authenticated', 'authenticated'),
  ('f6000000-0000-0000-0000-00000000000b', 'aa@test.dev', '{"display_name":"Adm Admin"}', 'authenticated', 'authenticated'),
  ('f6000000-0000-0000-0000-00000000000c', 'ab@test.dev', '{"display_name":"Adm Bdmin"}', 'authenticated', 'authenticated'),
  ('f6000000-0000-0000-0000-00000000000d', 'am@test.dev', '{"display_name":"Adm Member"}', 'authenticated', 'authenticated'),
  ('f6000000-0000-0000-0000-00000000000e', 'ax@test.dev', '{"display_name":"Adm Outsider"}', 'authenticated', 'authenticated');

set local role authenticated;
set local request.jwt.claims to '{"sub":"f6000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into public.communities (id, name, kind, created_by) values
  ('f7000000-0000-0000-0000-000000000001', 'Admin Crew', 'interest', 'f6000000-0000-0000-0000-00000000000a');
set local request.jwt.claims to '{"sub":"f6000000-0000-0000-0000-00000000000b","role":"authenticated"}';
insert into public.community_members (community_id, user_id) values ('f7000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-00000000000b');
set local request.jwt.claims to '{"sub":"f6000000-0000-0000-0000-00000000000c","role":"authenticated"}';
insert into public.community_members (community_id, user_id) values ('f7000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-00000000000c');
set local request.jwt.claims to '{"sub":"f6000000-0000-0000-0000-00000000000d","role":"authenticated"}';
insert into public.community_members (community_id, user_id) values ('f7000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-00000000000d');
insert into public.posts (id, author_id, community_id, body) values
  ('f8000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-00000000000d', 'f7000000-0000-0000-0000-000000000001', 'Spam spam spam');

-- Non-owners can't choose admins
select throws_ok($$ select public.set_community_role('f7000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-00000000000d', 'moderator') $$,
  '42501', null, 'a member cannot make themselves an admin');

-- The owner makes A and B admins
set local request.jwt.claims to '{"sub":"f6000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select lives_ok($$ select public.set_community_role('f7000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-00000000000b', 'moderator') $$,
  'the owner can make a member an admin');
select lives_ok($$ select public.set_community_role('f7000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-00000000000c', 'moderator') $$,
  'the owner can make a second admin');
select is((select m.role::text from public.conversation_members m
  join public.conversations c on c.id = m.conversation_id
  where c.community_id = 'f7000000-0000-0000-0000-000000000001' and m.user_id = 'f6000000-0000-0000-0000-00000000000b'),
  'moderator', 'the chat room follows the new admin');
select throws_ok($$ select public.set_community_role('f7000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-00000000000b', 'owner') $$,
  '22023', null, 'ownership is not handed over through set_community_role');
select throws_ok($$ select public.set_community_role('f7000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-00000000000a', 'member') $$,
  '22023', null, 'the owner cannot demote themselves');
select throws_ok($$ select public.set_community_role('f7000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-00000000000e', 'moderator') $$,
  '22023', null, 'an outsider cannot be made an admin');

-- Admins can't choose admins
set local request.jwt.claims to '{"sub":"f6000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select throws_ok($$ select public.set_community_role('f7000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-00000000000d', 'moderator') $$,
  '42501', null, 'an admin cannot make other admins');

-- Admins edit the crew; members don't
select lives_ok($$ update public.communities set name = 'Admin Crew Sydney', description = 'Edited'
  where id = 'f7000000-0000-0000-0000-000000000001' $$, 'an admin can edit the crew');
select is((select name from public.communities where id = 'f7000000-0000-0000-0000-000000000001'),
  'Admin Crew Sydney', 'the edit is saved');
set local request.jwt.claims to '{"sub":"f6000000-0000-0000-0000-00000000000d","role":"authenticated"}';
with u as (update public.communities set name = 'Hijacked' where id = 'f7000000-0000-0000-0000-000000000001' returning 1)
select is(count(*)::int, 0, 'a member cannot edit the crew') from u;

-- Admins delete posts
set local request.jwt.claims to '{"sub":"f6000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select lives_ok($$ select public.delete_post('f8000000-0000-0000-0000-000000000001') $$,
  'an admin can delete a member''s post');

-- Admins remove members, not other admins
with d as (delete from public.community_members
  where community_id = 'f7000000-0000-0000-0000-000000000001' and user_id = 'f6000000-0000-0000-0000-00000000000c' returning 1)
select is(count(*)::int, 0, 'an admin cannot remove another admin') from d;
with d as (delete from public.community_members
  where community_id = 'f7000000-0000-0000-0000-000000000001' and user_id = 'f6000000-0000-0000-0000-00000000000d' returning 1)
select is(count(*)::int, 1, 'an admin can remove a member') from d;

-- The owner removes admins, and demotes them
set local request.jwt.claims to '{"sub":"f6000000-0000-0000-0000-00000000000a","role":"authenticated"}';
with d as (delete from public.community_members
  where community_id = 'f7000000-0000-0000-0000-000000000001' and user_id = 'f6000000-0000-0000-0000-00000000000c' returning 1)
select is(count(*)::int, 1, 'the owner can remove an admin') from d;
select lives_ok($$ select public.set_community_role('f7000000-0000-0000-0000-000000000001', 'f6000000-0000-0000-0000-00000000000b', 'member') $$,
  'the owner can make an admin a member again');
select is((select role::text from public.community_members
  where community_id = 'f7000000-0000-0000-0000-000000000001' and user_id = 'f6000000-0000-0000-0000-00000000000b'),
  'member', 'the demotion is saved');

select * from finish();
rollback;
