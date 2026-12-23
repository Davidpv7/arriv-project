-- Which crews someone has joined is private: only members of a crew see who's on board.
begin;
create extension if not exists pgtap with schema extensions;

select plan(8);

-- Owner (O), member (M), outsider (X), M's second crew owner (P)
insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('fd000000-0000-0000-0000-00000000000a', 'mo@test.dev', '{"display_name":"Mp Owner"}', 'authenticated', 'authenticated'),
  ('fd000000-0000-0000-0000-00000000000b', 'mm@test.dev', '{"display_name":"Mp Member"}', 'authenticated', 'authenticated'),
  ('fd000000-0000-0000-0000-00000000000c', 'mx@test.dev', '{"display_name":"Mp Outsider"}', 'authenticated', 'authenticated'),
  ('fd000000-0000-0000-0000-00000000000d', 'mp@test.dev', '{"display_name":"Mp Other"}', 'authenticated', 'authenticated');

-- Two public crews: O's (O and M on board) and P's (P and M on board)
set local role authenticated;
set local request.jwt.claims to '{"sub":"fd000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into public.communities (id, name, kind, created_by) values
  ('fe000000-0000-0000-0000-000000000001', 'Open Crew', 'interest', 'fd000000-0000-0000-0000-00000000000a');
set local request.jwt.claims to '{"sub":"fd000000-0000-0000-0000-00000000000d","role":"authenticated"}';
insert into public.communities (id, name, kind, created_by) values
  ('fe000000-0000-0000-0000-000000000002', 'Other Crew', 'interest', 'fd000000-0000-0000-0000-00000000000d');
set local request.jwt.claims to '{"sub":"fd000000-0000-0000-0000-00000000000b","role":"authenticated"}';
insert into public.community_members (community_id, user_id) values
  ('fe000000-0000-0000-0000-000000000001', 'fd000000-0000-0000-0000-00000000000b'),
  ('fe000000-0000-0000-0000-000000000002', 'fd000000-0000-0000-0000-00000000000b');

-- Your own crews
select is((select count(*)::int from public.community_members where user_id = 'fd000000-0000-0000-0000-00000000000b'),
  2, 'you see all your own crews');

-- A member sees everyone in their crew
select is((select count(*)::int from public.community_members where community_id = 'fe000000-0000-0000-0000-000000000001'),
  2, 'a member sees who else is in their crew');

-- The owner sees their crew, but not M's other crew
set local request.jwt.claims to '{"sub":"fd000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select is((select count(*)::int from public.community_members where community_id = 'fe000000-0000-0000-0000-000000000001'),
  2, 'the owner sees their crew''s members');
select is((select array_agg(community_id::text) from public.community_members where user_id = 'fd000000-0000-0000-0000-00000000000b'),
  array['fe000000-0000-0000-0000-000000000001'], 'a fellow member sees only the crews you share');

-- An outsider sees no memberships, but still sees the crew and its count
set local request.jwt.claims to '{"sub":"fd000000-0000-0000-0000-00000000000c","role":"authenticated"}';
select is_empty($$ select 1 from public.community_members where user_id = 'fd000000-0000-0000-0000-00000000000b' $$,
  'an outsider cannot list someone''s crews');
select is_empty($$ select 1 from public.community_members where community_id = 'fe000000-0000-0000-0000-000000000001' $$,
  'an outsider cannot see a public crew''s members');
select is((select member_count from public.communities where id = 'fe000000-0000-0000-0000-000000000001'),
  2, 'an outsider still sees the member count');

-- Joining lets you see who's on board
insert into public.community_members (community_id, user_id) values
  ('fe000000-0000-0000-0000-000000000001', 'fd000000-0000-0000-0000-00000000000c');
select is((select count(*)::int from public.community_members where community_id = 'fe000000-0000-0000-0000-000000000001'),
  3, 'after joining, you see who else is on board');

select * from finish();
rollback;
