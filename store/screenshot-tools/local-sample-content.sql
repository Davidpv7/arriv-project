-- LOCAL ONLY: extra sample content for the store screenshots, on top of supabase/seed.sql.
-- Fictional people (Ana, Mateo, Lina). Never run this on the hosted project.
-- psql postgresql://postgres:postgres@127.0.0.1:54322/postgres -f store/screenshot-tools/local-sample-content.sql
begin;

-- Ana's Journey
insert into public.milestones (user_id, kind, title, status, happened_on, due_on, remind_on, visa_subclass, place, notes, visibility) values
  ('11111111-1111-4111-8111-111111111111', 'visa', 'Student visa granted', 'done', current_date - 450, null, null, '500', null, null, 'connections'),
  ('11111111-1111-4111-8111-111111111111', 'arrival', 'Landed in Sydney', 'done', current_date - 418, null, null, null, 'SYD', null, 'public'),
  ('11111111-1111-4111-8111-111111111111', 'education', 'Started my nursing course', 'done', current_date - 400, null, null, null, null, null, 'public'),
  ('11111111-1111-4111-8111-111111111111', 'work', 'First job in Australia', 'done', current_date - 310, null, null, null, null, 'Weekend shifts at a cafe in Newtown', 'connections'),
  ('11111111-1111-4111-8111-111111111111', 'home', 'Moved into my own place', 'done', current_date - 150, null, null, null, null, null, 'public'),
  ('11111111-1111-4111-8111-111111111111', 'visa', 'Visa expires', 'upcoming', null, current_date + 320, current_date + 230, '500', null, 'Start looking at my options early', 'private');

-- A few more recent postcards so the feed looks lived-in
insert into public.posts (author_id, community_id, kind, body, created_at) values
  ('22222222-2222-4222-8222-222222222222', 'c0000000-0000-4000-8000-000000000004', 'post',
   'Found a great community garden in Brunswick. If you''re new and want to meet people, come along on Sunday mornings!', now() - interval '40 minutes'),
  ('11111111-1111-4111-8111-111111111111', 'c0000000-0000-4000-8000-000000000003', 'question',
   'How did you balance study and part-time work in your first semester? Any tips for getting a roster that fits classes?', now() - interval '90 minutes');

-- Likes, a comment and a recent chat, so the feed and Chat look lived-in
insert into public.post_likes (post_id, user_id)
select p.id, u.id from public.posts p
cross join (values ('11111111-1111-4111-8111-111111111111'::uuid), ('33333333-3333-4333-8333-333333333333'::uuid)) u(id)
where p.body like 'Found a great community garden%' and p.author_id <> u.id;
insert into public.comments (post_id, author_id, body, created_at)
select id, '11111111-1111-4111-8111-111111111111', 'Love this! Saving it for when I visit Melbourne.', now() - interval '20 minutes'
from public.posts where body like 'Found a great community garden%';
insert into public.messages (conversation_id, sender_id, body, created_at) values
  ('a0000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'Yes! Should I bring anything?', now() - interval '50 minutes'),
  ('a0000000-0000-4000-8000-000000000001', '22222222-2222-4222-8222-222222222222', 'Just yourself. There''ll be people from all over, lots of first-timers too.', now() - interval '45 minutes'),
  ('a0000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'Perfect, see you there 🙌', now() - interval '44 minutes');

commit;
