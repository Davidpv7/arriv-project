-- Accounts made with Google or Apple: the email address never becomes a public name or handle.
begin;
create extension if not exists pgtap with schema extensions;

select plan(3);

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('fd000000-0000-0000-0000-00000000000a', 'secret.address@test.dev', '{}', 'authenticated', 'authenticated'),
  ('fd000000-0000-0000-0000-00000000000b', 'other.address@test.dev', '{"full_name":"Olga Auth"}', 'authenticated', 'authenticated');

select is((select display_name from public.profiles where id = 'fd000000-0000-0000-0000-00000000000a'),
  'Traveller', 'no name sent: a neutral name, not the email address');
select ok((select handle::text !~ 'secret|address' from public.profiles where id = 'fd000000-0000-0000-0000-00000000000a'),
  'no name sent: the handle doesn''t come from the email address either');
select is((select display_name from public.profiles where id = 'fd000000-0000-0000-0000-00000000000b'),
  'Olga Auth', 'a name from Google is used');

select * from finish();
rollback;
