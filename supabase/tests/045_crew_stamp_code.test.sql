-- A crew's stamp code: up to 3 capitals/digits or one flag, set by the creator,
-- changed only by the crew's owner or moderators.
begin;
create extension if not exists pgtap with schema extensions;

select plan(11);

-- Owner (O) and an outsider (X)
insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('f6000000-0000-0000-0000-00000000000a', 'so@test.dev', '{"display_name":"Stamp Owner"}', 'authenticated', 'authenticated'),
  ('f6000000-0000-0000-0000-00000000000b', 'sx@test.dev', '{"display_name":"Stamp Outsider"}', 'authenticated', 'authenticated');

set local role authenticated;
set local request.jwt.claims to '{"sub":"f6000000-0000-0000-0000-00000000000a","role":"authenticated"}';

select lives_ok($$ insert into public.communities (id, name, kind, created_by, stamp_code) values
  ('f7000000-0000-0000-0000-000000000001', 'Visas 186 in Tasmania', 'visa', 'f6000000-0000-0000-0000-00000000000a', 'TAS') $$,
  'a creator can choose letters');
select lives_ok($$ insert into public.communities (id, name, kind, created_by, stamp_code) values
  ('f7000000-0000-0000-0000-000000000002', 'Colombians in Perth', 'culture', 'f6000000-0000-0000-0000-00000000000a', '🇨🇴') $$,
  'a creator can choose a flag');
select lives_ok($$ insert into public.communities (id, name, kind, created_by) values
  ('f7000000-0000-0000-0000-000000000003', 'Surf Crew', 'interest', 'f6000000-0000-0000-0000-00000000000a') $$,
  'the code is optional');

select throws_ok($$ insert into public.communities (name, kind, created_by, stamp_code) values
  ('Too long', 'interest', 'f6000000-0000-0000-0000-00000000000a', 'TASM') $$,
  '23514', null, 'more than 3 characters is refused');
select throws_ok($$ insert into public.communities (name, kind, created_by, stamp_code) values
  ('Lower case', 'interest', 'f6000000-0000-0000-0000-00000000000a', 'tas') $$,
  '23514', null, 'lower case is refused (the app capitalises)');
select throws_ok($$ insert into public.communities (name, kind, created_by, stamp_code) values
  ('Any emoji', 'interest', 'f6000000-0000-0000-0000-00000000000a', '😀') $$,
  '23514', null, 'an emoji that is not a flag is refused');
select throws_ok($$ insert into public.communities (name, kind, created_by, stamp_code) values
  ('Two flags', 'interest', 'f6000000-0000-0000-0000-00000000000a', '🇨🇴🇧🇷') $$,
  '23514', null, 'only one flag');
select throws_ok($$ insert into public.communities (name, kind, created_by, stamp_code) values
  ('Rude crew', 'interest', 'f6000000-0000-0000-0000-00000000000a', 'KKK') $$,
  '23514', null, 'blocked words are refused');

-- Changing it later: the owner can, an outsider can't
set local request.jwt.claims to '{"sub":"f6000000-0000-0000-0000-00000000000b","role":"authenticated"}';
with u as (update public.communities set stamp_code = 'LOL'
  where id = 'f7000000-0000-0000-0000-000000000001' returning 1)
select is(count(*)::int, 0, 'an outsider cannot change a crew''s code') from u;

set local request.jwt.claims to '{"sub":"f6000000-0000-0000-0000-00000000000a","role":"authenticated"}';
with u as (update public.communities set stamp_code = 'HBA'
  where id = 'f7000000-0000-0000-0000-000000000001' returning 1)
select is(count(*)::int, 1, 'the owner can change the code') from u;
select is((select stamp_code from public.communities where id = 'f7000000-0000-0000-0000-000000000001'),
  'HBA', 'the new code is saved');

select * from finish();
rollback;
