-- Browse by type: crew counts per type and place, and trending crews (public only).
begin;
create extension if not exists pgtap with schema extensions;

select plan(12);

-- Creator (C) and four people who join (J1–J4)
insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('fd000000-0000-0000-0000-00000000000c', 'bc@test.dev', '{"display_name":"Browse Creator"}', 'authenticated', 'authenticated'),
  ('fd000000-0000-0000-0000-000000000001', 'b1@test.dev', '{"display_name":"Browse One"}', 'authenticated', 'authenticated'),
  ('fd000000-0000-0000-0000-000000000002', 'b2@test.dev', '{"display_name":"Browse Two"}', 'authenticated', 'authenticated'),
  ('fd000000-0000-0000-0000-000000000003', 'b3@test.dev', '{"display_name":"Browse Three"}', 'authenticated', 'authenticated'),
  ('fd000000-0000-0000-0000-000000000004', 'b4@test.dev', '{"display_name":"Browse Four"}', 'authenticated', 'authenticated');

-- Crews: busy (4 people talking in posts, comments and chat), chatty (one person sends 50
-- messages, two others one each), deleted (3 people but one post deleted), old (3 people,
-- 10 days ago), hidden (private, 3 people), and two Testville city crews spelled differently.
insert into public.communities (id, name, kind, city, is_private, created_by) values
  ('fe000000-0000-0000-0000-000000000001', 'Busy Browse Crew', 'interest', null, false, 'fd000000-0000-0000-0000-00000000000c'),
  ('fe000000-0000-0000-0000-000000000002', 'Chatty Browse Crew', 'interest', null, false, 'fd000000-0000-0000-0000-00000000000c'),
  ('fe000000-0000-0000-0000-000000000003', 'Old Browse Crew', 'interest', null, false, 'fd000000-0000-0000-0000-00000000000c'),
  ('fe000000-0000-0000-0000-000000000004', 'Hidden Browse Crew', 'interest', null, true, 'fd000000-0000-0000-0000-00000000000c'),
  ('fe000000-0000-0000-0000-000000000005', 'Testville One', 'city', 'Testville', false, 'fd000000-0000-0000-0000-00000000000c'),
  ('fe000000-0000-0000-0000-000000000006', 'Testville Two', 'city', ' testville ', false, 'fd000000-0000-0000-0000-00000000000c'),
  ('fe000000-0000-0000-0000-000000000007', 'Deleted Browse Crew', 'interest', null, false, 'fd000000-0000-0000-0000-00000000000c');

-- Busy: a post by J1, a comment by J2, chat messages by J3, J4 and J1 again
insert into public.posts (id, author_id, community_id, body) values
  ('ff000000-0000-0000-0000-000000000001', 'fd000000-0000-0000-0000-000000000001', 'fe000000-0000-0000-0000-000000000001', 'Hello crew');
insert into public.comments (post_id, author_id, body) values
  ('ff000000-0000-0000-0000-000000000001', 'fd000000-0000-0000-0000-000000000002', 'Hi!');
insert into public.messages (conversation_id, sender_id, body)
select v.id, u::uuid, 'Hey'
from public.conversations v,
  unnest(array['fd000000-0000-0000-0000-000000000003', 'fd000000-0000-0000-0000-000000000004', 'fd000000-0000-0000-0000-000000000001']) u
where v.community_id = 'fe000000-0000-0000-0000-000000000001';

-- Chatty: J1 sends 50 messages, J2 and J3 one each
insert into public.messages (conversation_id, sender_id, body)
select v.id, 'fd000000-0000-0000-0000-000000000001', 'Message ' || n
from public.conversations v, generate_series(1, 50) n
where v.community_id = 'fe000000-0000-0000-0000-000000000002';
insert into public.messages (conversation_id, sender_id, body)
select v.id, u::uuid, 'Hi'
from public.conversations v,
  unnest(array['fd000000-0000-0000-0000-000000000002', 'fd000000-0000-0000-0000-000000000003']) u
where v.community_id = 'fe000000-0000-0000-0000-000000000002';

-- Old, hidden and deleted: a post each by J1, J2 and J3
insert into public.posts (author_id, community_id, body, created_at, deleted_at)
select u::uuid, c.id, 'Post', c.at, case when c.del and u = 'fd000000-0000-0000-0000-000000000003' then now() end
from (values
  ('fe000000-0000-0000-0000-000000000003'::uuid, now() - interval '10 days', false),
  ('fe000000-0000-0000-0000-000000000004'::uuid, now(), false),
  ('fe000000-0000-0000-0000-000000000007'::uuid, now(), true)
) c(id, at, del),
unnest(array['fd000000-0000-0000-0000-000000000001', 'fd000000-0000-0000-0000-000000000002', 'fd000000-0000-0000-0000-000000000003']) u;

set local role authenticated;
set local request.jwt.claims to '{"sub":"fd000000-0000-0000-0000-000000000004","role":"authenticated"}';

-- Counts
select is(
  (select crews from public.community_counts() where kind = 'city' and lower(city) = 'testville'),
  2, 'different spellings of a city count as one place');
select is(
  (select count(*)::int from public.community_counts() where kind = 'city' and lower(city) = 'testville'),
  1, 'each place appears once');
select ok(
  (select sum(crews) from public.community_counts() where kind = 'interest') >= 4,
  'private crews are counted, as they are findable');

-- Trending
select is(
  (select active_people from public.trending_communities('interest', null, 20)
   where community_id = 'fe000000-0000-0000-0000-000000000001'),
  4, 'people who post, comment or chat all count, each once');
select is(
  (select community_id from public.trending_communities('interest', null, 1)),
  'fe000000-0000-0000-0000-000000000001'::uuid, 'the crew with the most people talking comes first');
select is(
  (select active_people from public.trending_communities('interest', null, 20)
   where community_id = 'fe000000-0000-0000-0000-000000000002'),
  3, 'one person sending 50 messages counts once');
select ok(
  not exists (select 1 from public.trending_communities('interest', null, 20)
              where community_id = 'fe000000-0000-0000-0000-000000000007'),
  'deleted posts do not count, and fewer than 3 people is not trending');
select ok(
  not exists (select 1 from public.trending_communities('interest', null, 20)
              where community_id = 'fe000000-0000-0000-0000-000000000003'),
  'activity older than 7 days does not count');
select ok(
  not exists (select 1 from public.trending_communities(null, null, 20)
              where community_id = 'fe000000-0000-0000-0000-000000000004'),
  'a private crew is never trending');
select ok(
  not exists (select 1 from public.trending_communities('city', null, 20)
              where community_id = 'fe000000-0000-0000-0000-000000000001'),
  'the type filter keeps other types out');

-- Signed-out visitors can't call either function
reset role;
set local role anon;
select throws_ok('select * from public.community_counts()', '42501', null,
  'signed-out visitors cannot count crews');
select throws_ok('select * from public.trending_communities()', '42501', null,
  'signed-out visitors cannot see trending crews');

select * from finish();
rollback;
