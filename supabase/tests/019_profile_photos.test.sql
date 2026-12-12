-- Profile photos: the owner uploads, finds and deletes their own files; nobody else can.
begin;
create extension if not exists pgtap with schema extensions;

select plan(7);

-- Owner (O) and another user (X)
insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('f1100000-0000-0000-0000-00000000000a', 'po@photo.dev', '{"display_name":"Photo Owner"}', 'authenticated', 'authenticated'),
  ('f1100000-0000-0000-0000-00000000000b', 'px@photo.dev', '{"display_name":"Photo Other"}', 'authenticated', 'authenticated');
set local storage.allow_delete_query = 'true'; -- lets the delete-policy checks run in SQL

set local role authenticated;
set local request.jwt.claims to '{"sub":"f1100000-0000-0000-0000-00000000000a","role":"authenticated"}';
select lives_ok($$
  insert into storage.objects (bucket_id, name, owner_id)
  values ('avatars', 'f1100000-0000-0000-0000-00000000000a/1.jpg', 'f1100000-0000-0000-0000-00000000000a')
$$, 'the owner can upload a photo into their own folder');
select isnt_empty($$
  select 1 from storage.objects where bucket_id = 'avatars' and name = 'f1100000-0000-0000-0000-00000000000a/1.jpg'
$$, 'the owner can find their own photo (needed to delete it)');

set local request.jwt.claims to '{"sub":"f1100000-0000-0000-0000-00000000000b","role":"authenticated"}';
select throws_ok($$
  insert into storage.objects (bucket_id, name, owner_id)
  values ('avatars', 'f1100000-0000-0000-0000-00000000000a/2.jpg', 'f1100000-0000-0000-0000-00000000000b')
$$, '42501', null, 'nobody can upload into someone else''s photo folder');
select is_empty($$
  select 1 from storage.objects where bucket_id = 'avatars' and name like 'f1100000-0000-0000-0000-00000000000a/%'
$$, 'another user cannot list someone''s photo files');
with d as (delete from storage.objects where bucket_id = 'avatars' and name like 'f1100000-0000-0000-0000-00000000000a/%' returning 1)
select is(count(*)::int, 0, 'another user cannot delete someone''s photo') from d;

set local request.jwt.claims to '{"sub":"f1100000-0000-0000-0000-00000000000a","role":"authenticated"}';
with d as (delete from storage.objects where bucket_id = 'avatars' and name = 'f1100000-0000-0000-0000-00000000000a/1.jpg' returning 1)
select is(count(*)::int, 1, 'the owner can delete their own photo');
select is_empty($$
  select 1 from storage.objects where bucket_id = 'avatars' and name like 'f1100000-0000-0000-0000-00000000000a/%'
$$, 'the photo is gone after removing it');

select * from finish();
rollback;
