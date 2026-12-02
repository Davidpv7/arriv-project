-- Profile posts choose who sees them (everyone / connections only), and Discover shows
-- everyone's public posts plus public crews, never connections-only or private-crew posts.
begin;
create extension if not exists pgtap with schema extensions;

select plan(16);

-- Author (A), connection (C), stranger (S), someone A blocked (B)
insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('a2500000-0000-0000-0000-00000000000a', 'aud-a@test.dev', '{"display_name":"Aud Author"}', 'authenticated', 'authenticated'),
  ('a2500000-0000-0000-0000-00000000000c', 'aud-c@test.dev', '{"display_name":"Aud Connection"}', 'authenticated', 'authenticated'),
  ('a2500000-0000-0000-0000-00000000000d', 'aud-s@test.dev', '{"display_name":"Aud Stranger"}', 'authenticated', 'authenticated'),
  ('a2500000-0000-0000-0000-00000000000b', 'aud-b@test.dev', '{"display_name":"Aud Blocked"}', 'authenticated', 'authenticated');

set local role authenticated;

-- A connects with C
set local request.jwt.claims to '{"sub":"a2500000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into public.connections (requester_id, addressee_id)
  values ('a2500000-0000-0000-0000-00000000000a', 'a2500000-0000-0000-0000-00000000000c');
insert into public.blocks (blocker_id, blocked_id)
  values ('a2500000-0000-0000-0000-00000000000a', 'a2500000-0000-0000-0000-00000000000b');
set local request.jwt.claims to '{"sub":"a2500000-0000-0000-0000-00000000000c","role":"authenticated"}';
update public.connections set status = 'accepted'
  where requester_id = 'a2500000-0000-0000-0000-00000000000a' and addressee_id = 'a2500000-0000-0000-0000-00000000000c';

-- A posts: one for everyone, one for connections, one in a public crew, one in a private crew
set local request.jwt.claims to '{"sub":"a2500000-0000-0000-0000-00000000000a","role":"authenticated"}';
select lives_ok($$ insert into public.posts (id, author_id, body, audience) values
  ('a2600000-0000-0000-0000-000000000001', 'a2500000-0000-0000-0000-00000000000a', 'Hello everyone', 'everyone') $$,
  'a profile post can be for everyone');
select lives_ok($$ insert into public.posts (id, author_id, body, audience) values
  ('a2600000-0000-0000-0000-000000000002', 'a2500000-0000-0000-0000-00000000000a', 'Just my people', 'connections') $$,
  'a profile post can be for connections only');
select is((select audience::text from public.posts where id = 'a2600000-0000-0000-0000-000000000001'),
  'everyone', 'the default audience is everyone');

insert into public.communities (id, name, kind, created_by) values
  ('a2700000-0000-0000-0000-000000000001', 'Open Audience Crew', 'interest', 'a2500000-0000-0000-0000-00000000000a');
reset role;
insert into public.communities (id, name, kind, created_by, is_private) values
  ('a2700000-0000-0000-0000-000000000002', 'Closed Audience Crew', 'interest', 'a2500000-0000-0000-0000-00000000000a', true);
insert into public.community_members (community_id, user_id, role)
  values ('a2700000-0000-0000-0000-000000000002', 'a2500000-0000-0000-0000-00000000000a', 'owner')
  on conflict do nothing;
set local role authenticated;
set local request.jwt.claims to '{"sub":"a2500000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into public.posts (id, author_id, community_id, body) values
  ('a2600000-0000-0000-0000-000000000003', 'a2500000-0000-0000-0000-00000000000a', 'a2700000-0000-0000-0000-000000000001', 'In the open crew'),
  ('a2600000-0000-0000-0000-000000000004', 'a2500000-0000-0000-0000-00000000000a', 'a2700000-0000-0000-0000-000000000002', 'In the closed crew');
select throws_ok($$ insert into public.posts (author_id, community_id, body, audience) values
  ('a2500000-0000-0000-0000-00000000000a', 'a2700000-0000-0000-0000-000000000001', 'Crew post', 'connections') $$,
  '23514', null, 'crew posts follow the crew, not an audience');

-- The author sees both profile posts
select is((select count(*)::int from public.posts where author_id = 'a2500000-0000-0000-0000-00000000000a' and community_id is null),
  2, 'the author sees both of their profile posts');

-- A connection sees both; in their home feed too
set local request.jwt.claims to '{"sub":"a2500000-0000-0000-0000-00000000000c","role":"authenticated"}';
select is((select count(*)::int from public.posts where author_id = 'a2500000-0000-0000-0000-00000000000a' and community_id is null),
  2, 'a connection sees connections-only posts');
select ok(exists (select 1 from public.get_home_feed() where id = 'a2600000-0000-0000-0000-000000000002'),
  'connections-only posts are in a connection''s home feed');

-- A stranger sees only the public one, and can't comment on or like the other
set local request.jwt.claims to '{"sub":"a2500000-0000-0000-0000-00000000000d","role":"authenticated"}';
select results_eq($$ select id::text from public.posts where author_id = 'a2500000-0000-0000-0000-00000000000a' and community_id is null $$,
  $$ values ('a2600000-0000-0000-0000-000000000001') $$, 'a stranger sees only the everyone post');
select throws_ok($$ insert into public.comments (post_id, author_id, body) values
  ('a2600000-0000-0000-0000-000000000002', 'a2500000-0000-0000-0000-00000000000d', 'Hi') $$,
  '42501', null, 'a stranger cannot comment on a connections-only post');
select throws_ok($$ insert into public.post_likes (post_id, user_id) values
  ('a2600000-0000-0000-0000-000000000002', 'a2500000-0000-0000-0000-00000000000d') $$,
  '42501', null, 'a stranger cannot like a connections-only post');

-- Discover, as the stranger
select ok(exists (select 1 from public.get_discover_feed() where id = 'a2600000-0000-0000-0000-000000000001'),
  'Discover has everyone posts');
select ok(exists (select 1 from public.get_discover_feed() where id = 'a2600000-0000-0000-0000-000000000003'),
  'Discover has posts from public crews');
select ok(not exists (select 1 from public.get_discover_feed() where id = 'a2600000-0000-0000-0000-000000000002'),
  'Discover never has connections-only posts');
select ok(not exists (select 1 from public.get_discover_feed() where id = 'a2600000-0000-0000-0000-000000000004'),
  'Discover never has private crew posts');

-- Blocked people see none of it
set local request.jwt.claims to '{"sub":"a2500000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is((select count(*)::int from public.posts where author_id = 'a2500000-0000-0000-0000-00000000000a'),
  0, 'a blocked person sees none of the author''s posts');
select ok(not exists (select 1 from public.get_discover_feed() where author_id = 'a2500000-0000-0000-0000-00000000000a'),
  'nor in Discover');

select * from finish();
rollback;
