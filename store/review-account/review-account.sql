-- App store reviewer demo account + a demo partner, with sample content.
-- Everything lives in a PRIVATE community (only these two are members), so real
-- members never see it. No profile posts (those are visible to everyone).
-- Journey stamps never count in visa stats (share_stats stays false).
-- Remove it all: delete from auth.users where id in (R, T); (cascades).
begin;

do $$
declare
  u record;
begin
  for u in
    select * from (values
      ('a11ce000-0000-4000-8000-00000000a001'::uuid, 'review@arrivsocial.com', 'Arriv Review', '__REVIEW_PW__'),
      ('a11ce000-0000-4000-8000-00000000a002'::uuid, 'team@arrivsocial.com', 'Arriv Team', '__TEAM_PW__')
    ) as t(id, email, display_name, pw)
  loop
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change, email_change_token_new
    ) values (
      '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
      extensions.crypt(u.pw, extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}', jsonb_build_object('display_name', u.display_name),
      now(), now(), '', '', '', ''
    );
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (
      gen_random_uuid(), u.id, u.id::text,
      jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
      'email', now(), now(), now()
    );
  end loop;
end $$;

update public.profiles set
  handle = 'arriv_review', bio = 'Demo account for app store review.',
  origin_country = 'GB', city = 'Sydney', arrived_on = current_date - 240, onboarded_at = now()
where id = 'a11ce000-0000-4000-8000-00000000a001';
update public.profiles set
  handle = 'arriv_team', bio = 'The team behind Arriv. Demo content for app store review.',
  origin_country = 'AU', city = 'Sydney', arrived_on = current_date - 900, onboarded_at = now()
where id = 'a11ce000-0000-4000-8000-00000000a002';

update public.profile_visas set visa_subclass = '500', visibility = 'connections'
where user_id = 'a11ce000-0000-4000-8000-00000000a001';

insert into public.connections (requester_id, addressee_id, status, accepted_at) values
  ('a11ce000-0000-4000-8000-00000000a002', 'a11ce000-0000-4000-8000-00000000a001', 'accepted', now() - interval '6 days');

-- Private community (creator becomes owner via trigger; its chat room is created too).
insert into public.communities (id, name, description, kind, city, tags, stamp_color, stamp_code, is_private, created_by) values
  ('a11ce000-0000-4000-8000-00000000c001', 'Arriv Review Space',
   'A private demo community for app store review. Only the demo accounts are members.',
   'city', 'Sydney', '{demo}', 'sky', 'AR', true, 'a11ce000-0000-4000-8000-00000000a002');
insert into public.community_members (community_id, user_id) values
  ('a11ce000-0000-4000-8000-00000000c001', 'a11ce000-0000-4000-8000-00000000a001');

insert into public.posts (id, author_id, community_id, kind, body, created_at) values
  ('a11ce000-0000-4000-8000-00000000d001', 'a11ce000-0000-4000-8000-00000000a002', 'a11ce000-0000-4000-8000-00000000c001', 'post',
   'Welcome to the review space! This is how a community looks on Arriv: people on a visa sharing posts, questions and what helped them.', now() - interval '5 days'),
  ('a11ce000-0000-4000-8000-00000000d002', 'a11ce000-0000-4000-8000-00000000a001', 'a11ce000-0000-4000-8000-00000000c001', 'question',
   'Which bank did you open your first account with after you landed? Trying to choose before my first payday.', now() - interval '2 days'),
  ('a11ce000-0000-4000-8000-00000000d003', 'a11ce000-0000-4000-8000-00000000a002', 'a11ce000-0000-4000-8000-00000000c001', 'post',
   'Reminder: Arriv is people sharing experience, not advice. For official visa information go to homeaffairs.gov.au, and for advice about your situation talk to a registered migration agent.', now() - interval '1 day');

insert into public.comments (id, post_id, author_id, parent_id, body, created_at) values
  ('a11ce000-0000-4000-8000-00000000e001', 'a11ce000-0000-4000-8000-00000000d002', 'a11ce000-0000-4000-8000-00000000a002', null,
   'I picked the one with a branch near work, but compare the monthly fees first.', now() - interval '40 hours'),
  ('a11ce000-0000-4000-8000-00000000e002', 'a11ce000-0000-4000-8000-00000000d002', 'a11ce000-0000-4000-8000-00000000a001', 'a11ce000-0000-4000-8000-00000000e001',
   'Thanks, that helps!', now() - interval '38 hours');

insert into public.post_likes (post_id, user_id) values
  ('a11ce000-0000-4000-8000-00000000d001', 'a11ce000-0000-4000-8000-00000000a001'),
  ('a11ce000-0000-4000-8000-00000000d002', 'a11ce000-0000-4000-8000-00000000a002');

-- Chat: a direct chat between the two, and a message in the community room.
insert into public.conversations (id, kind, title, created_by) values
  ('a11ce000-0000-4000-8000-00000000f001', 'direct', null, 'a11ce000-0000-4000-8000-00000000a002');
insert into public.conversation_members (conversation_id, user_id, role, last_read_at) values
  ('a11ce000-0000-4000-8000-00000000f001', 'a11ce000-0000-4000-8000-00000000a002', 'member', now()),
  ('a11ce000-0000-4000-8000-00000000f001', 'a11ce000-0000-4000-8000-00000000a001', 'member', now() - interval '1 day');
insert into public.messages (conversation_id, sender_id, body, created_at)
select v.c, v.s, v.b, now() - v.ago
from (values
  ('a11ce000-0000-4000-8000-00000000f001'::uuid, 'a11ce000-0000-4000-8000-00000000a002'::uuid, 'Hi! Welcome to Arriv. Glad you found the review space.', interval '26 hours'),
  ('a11ce000-0000-4000-8000-00000000f001', 'a11ce000-0000-4000-8000-00000000a001', 'Thanks! Is there a meetup for newcomers this month?', interval '25 hours'),
  ('a11ce000-0000-4000-8000-00000000f001', 'a11ce000-0000-4000-8000-00000000a002', 'Yes, Saturday afternoon. I''ll post the details in the community.', interval '3 hours'),
  ((select id from public.conversations where community_id = 'a11ce000-0000-4000-8000-00000000c001'),
   'a11ce000-0000-4000-8000-00000000a002', 'Welcome to everyone who joined this week!', interval '20 hours')
) as v(c, s, b, ago)
order by v.ago desc;

-- Journey: one stamp per visibility, plus a coming-up item with a reminder.
insert into public.milestones (user_id, kind, title, status, happened_on, due_on, remind_on, visa_subclass, place, notes, visibility) values
  ('a11ce000-0000-4000-8000-00000000a001', 'visa', 'Student visa granted', 'done', current_date - 260, null, null, '500', null, null, 'connections'),
  ('a11ce000-0000-4000-8000-00000000a001', 'arrival', 'Landed in Sydney', 'done', current_date - 240, null, null, null, 'SYD', null, 'public'),
  ('a11ce000-0000-4000-8000-00000000a001', 'education', 'Started my course', 'done', current_date - 225, null, null, null, null, 'First week of classes', 'private'),
  ('a11ce000-0000-4000-8000-00000000a001', 'visa', 'Visa expires', 'upcoming', null, current_date + 500, current_date + 400, '500', null, 'Demo reminder for app review', 'private');

commit;
