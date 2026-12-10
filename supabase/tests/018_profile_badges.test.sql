-- Badges are given by Arriv only: members can see them but never change them.
begin;
create extension if not exists pgtap with schema extensions;

select plan(6);

update public.profiles set badges = '{founding_member}' where 'founder' = any (badges); -- seed data

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('fc000000-0000-0000-0000-00000000000a', 'ba@test.dev', '{"display_name":"Badge Alpha"}', 'authenticated', 'authenticated'),
  ('fc000000-0000-0000-0000-00000000000b', 'bb@test.dev', '{"display_name":"Badge Bravo"}', 'authenticated', 'authenticated');

select is((select badges::text from public.profiles where id = 'fc000000-0000-0000-0000-00000000000a'),
  '{founding_member}', 'people who join now are founding members');

update public.profiles set badges = '{founder,founding_member}' where id = 'fc000000-0000-0000-0000-00000000000b';
select throws_ok($$ update public.profiles set badges = '{founder}' where id = 'fc000000-0000-0000-0000-00000000000a' $$,
  '23505', null, 'there is only one founder');

set local role authenticated;
set local request.jwt.claims to '{"sub":"fc000000-0000-0000-0000-00000000000a","role":"authenticated"}';

select is((select badges::text from public.profiles where id = 'fc000000-0000-0000-0000-00000000000b'),
  '{founder,founding_member}', 'members can see someone else''s badges');
select throws_ok($$ update public.profiles set badges = '{founder}' where id = 'fc000000-0000-0000-0000-00000000000a' $$,
  '42501', null, 'a member cannot give themselves a badge');
select throws_ok($$ update public.profiles set badges = '{}' where id = 'fc000000-0000-0000-0000-00000000000b' $$,
  '42501', null, 'a member cannot change someone else''s badges');
select lives_ok($$ update public.profiles set bio = 'Hi' where id = 'fc000000-0000-0000-0000-00000000000a' $$,
  'the rest of the profile still saves');

select * from finish();
rollback;
