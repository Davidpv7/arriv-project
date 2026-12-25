-- Chat inbox signals (25 Dec 2026): a new message sends a private broadcast to each
-- member's own inbox topic; nobody else can hear it, and blocked members get none.
begin;
create extension if not exists pgtap with schema extensions;

select plan(8);

-- Sender (S), member (M), outsider (X), member who blocked the sender (B)
insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('f0100000-0000-0000-0000-00000000000a', 'is@test.dev', '{"display_name":"Inbox Sender"}', 'authenticated', 'authenticated'),
  ('f0100000-0000-0000-0000-00000000000b', 'im@test.dev', '{"display_name":"Inbox Member"}', 'authenticated', 'authenticated'),
  ('f0100000-0000-0000-0000-00000000000c', 'ix@test.dev', '{"display_name":"Inbox Outsider"}', 'authenticated', 'authenticated'),
  ('f0100000-0000-0000-0000-00000000000d', 'ib@test.dev', '{"display_name":"Inbox Blocker"}', 'authenticated', 'authenticated');

insert into public.conversations (id, kind, title, created_by)
  values ('f0200000-0000-0000-0000-000000000001', 'group', 'Inbox test', 'f0100000-0000-0000-0000-00000000000a');
insert into public.conversation_members (conversation_id, user_id, role) values
  ('f0200000-0000-0000-0000-000000000001', 'f0100000-0000-0000-0000-00000000000a', 'owner'),
  ('f0200000-0000-0000-0000-000000000001', 'f0100000-0000-0000-0000-00000000000b', 'member'),
  ('f0200000-0000-0000-0000-000000000001', 'f0100000-0000-0000-0000-00000000000d', 'member');
insert into public.blocks (blocker_id, blocked_id)
  values ('f0100000-0000-0000-0000-00000000000d', 'f0100000-0000-0000-0000-00000000000a');

-- As Sender: send one message -----------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub":"f0100000-0000-0000-0000-00000000000a","role":"authenticated"}';
select lives_ok($$
  insert into public.messages (conversation_id, sender_id, body)
  values ('f0200000-0000-0000-0000-000000000001', 'f0100000-0000-0000-0000-00000000000a', 'Hello inbox')
$$, 'a member can send a message');

-- What the trigger sent (read as the database owner).
reset role;
select is(
  (select array_agg(topic order by topic) from realtime.messages
   where payload ->> 'conversation_id' = 'f0200000-0000-0000-0000-000000000001'),
  array['inbox:f0100000-0000-0000-0000-00000000000a', 'inbox:f0100000-0000-0000-0000-00000000000b'],
  'the sender and the member get a signal; the member who blocked the sender does not');
select is(
  (select bool_and(private) from realtime.messages
   where payload ->> 'conversation_id' = 'f0200000-0000-0000-0000-000000000001'),
  true, 'inbox signals are private');
select is(
  (select array_agg(distinct k) from realtime.messages, jsonb_object_keys(payload) k
   where payload ->> 'conversation_id' = 'f0200000-0000-0000-0000-000000000001'),
  array['conversation_id', 'id'], 'the signal carries only the conversation id (plus its own id)');

-- Who can hear which topic (Realtime sets realtime.topic when someone joins) ---------
set local role authenticated;
set local request.jwt.claims to '{"sub":"f0100000-0000-0000-0000-00000000000b","role":"authenticated"}';
set local realtime.topic to 'inbox:f0100000-0000-0000-0000-00000000000b';
select is((select count(*)::int from realtime.messages
  where payload ->> 'conversation_id' = 'f0200000-0000-0000-0000-000000000001'), 1,
  'a member can hear their own inbox');
set local realtime.topic to 'inbox:f0100000-0000-0000-0000-00000000000a';
select is((select count(*)::int from realtime.messages), 0,
  'a member cannot hear someone else''s inbox');

set local request.jwt.claims to '{"sub":"f0100000-0000-0000-0000-00000000000c","role":"authenticated"}';
set local realtime.topic to 'inbox:f0100000-0000-0000-0000-00000000000b';
select is((select count(*)::int from realtime.messages), 0,
  'an outsider cannot hear a member''s inbox');

select throws_ok($$
  insert into realtime.messages (topic, extension, payload, event, private)
  values ('inbox:f0100000-0000-0000-0000-00000000000b', 'broadcast', '{}', 'message', true)
$$, '42501', null, 'nobody can send on an inbox topic from the app');

select * from finish();
rollback;
