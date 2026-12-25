-- Free Backpack limit (25 Dec 2026): 10 documents each, checked on the row and on the file.
begin;
create extension if not exists pgtap with schema extensions;

select plan(9);

-- Owner (O), founding member already over the limit (F), other user (X)
insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('f6100000-0000-0000-0000-00000000000a', 'lo@test.dev', '{"display_name":"Limit Owner"}', 'authenticated', 'authenticated'),
  ('f6100000-0000-0000-0000-00000000000f', 'lf@test.dev', '{"display_name":"Limit Founder"}', 'authenticated', 'authenticated'),
  ('f6100000-0000-0000-0000-00000000000b', 'lx@test.dev', '{"display_name":"Limit Other"}', 'authenticated', 'authenticated');
set local storage.allow_delete_query = 'true';

create temp table folders on commit drop as
  select owner_id, id from public.backpack_folders where kind = 'identity'
  and owner_id in ('f6100000-0000-0000-0000-00000000000a', 'f6100000-0000-0000-0000-00000000000f');
grant select on folders to authenticated;

-- A file plus its document row, as whoever is signed in.
create function pg_temp.pack(p_owner uuid, p_n int) returns void language plpgsql as $$
declare
  doc uuid := ('f8100000-0000-0000-0000-' || lpad(p_n::text, 12, '0'))::uuid;
begin
  insert into storage.objects (bucket_id, name, owner_id, metadata)
  values ('backpack', p_owner::text || '/' || doc, p_owner::text, '{"mimetype":"application/pdf","size":1000}');
  insert into public.documents (id, owner_id, folder_id, name, storage_path, mime_type, size_bytes, uploaded_by)
  values (doc, p_owner, (select id from folders where owner_id = p_owner), 'Doc ' || p_n,
    p_owner::text || '/' || doc, 'application/pdf', 1000, p_owner);
end;
$$;
grant execute on function pg_temp.pack(uuid, int) to authenticated;

-- The founding member packed 12 before the limit existed (added as the database owner).
alter table public.documents disable trigger documents_cap;
select pg_temp.pack('f6100000-0000-0000-0000-00000000000f', 100 + n) from generate_series(1, 12) n;
alter table public.documents enable trigger documents_cap;

-- As Owner ------------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub":"f6100000-0000-0000-0000-00000000000a","role":"authenticated"}';

select lives_ok($$ select pg_temp.pack('f6100000-0000-0000-0000-00000000000a', n) from generate_series(1, 10) n $$,
  'the owner can pack 10 documents');
select is((select count(*)::int from public.documents), 10, 'the owner has 10 documents');
select throws_ok($$
  insert into storage.objects (bucket_id, name, owner_id, metadata)
  values ('backpack', 'f6100000-0000-0000-0000-00000000000a/f8100000-0000-0000-0000-000000000011',
    'f6100000-0000-0000-0000-00000000000a', '{"mimetype":"application/pdf","size":1000}')
$$, '42501', null, 'an 11th file is refused by the backpack bucket');

-- The bucket is the first check; the row check catches a file that got in some other way.
reset role;
insert into storage.objects (bucket_id, name, owner_id, metadata)
values ('backpack', 'f6100000-0000-0000-0000-00000000000a/f8100000-0000-0000-0000-000000000011',
  'f6100000-0000-0000-0000-00000000000a', '{"mimetype":"application/pdf","size":1000}');
set local role authenticated;
select throws_ok($$
  insert into public.documents (id, owner_id, folder_id, name, storage_path, mime_type, size_bytes, uploaded_by)
  values ('f8100000-0000-0000-0000-000000000011', 'f6100000-0000-0000-0000-00000000000a',
    (select id from folders where owner_id = 'f6100000-0000-0000-0000-00000000000a'), 'Doc 11',
    'f6100000-0000-0000-0000-00000000000a/f8100000-0000-0000-0000-000000000011', 'application/pdf', 1000,
    'f6100000-0000-0000-0000-00000000000a')
$$, '54000', 'Your Backpack is full', 'an 11th document is refused');

-- Removing one makes room again.
delete from public.documents where id = 'f8100000-0000-0000-0000-000000000001';
select lives_ok($$
  insert into public.documents (id, owner_id, folder_id, name, storage_path, mime_type, size_bytes, uploaded_by)
  values ('f8100000-0000-0000-0000-000000000011', 'f6100000-0000-0000-0000-00000000000a',
    (select id from folders where owner_id = 'f6100000-0000-0000-0000-00000000000a'), 'Doc 11',
    'f6100000-0000-0000-0000-00000000000a/f8100000-0000-0000-0000-000000000011', 'application/pdf', 1000,
    'f6100000-0000-0000-0000-00000000000a')
$$, 'after removing a document, another can be packed');

-- The limit counts documents, not files: one left behind by a failed delete doesn't fill the Backpack.
delete from public.documents where id = 'f8100000-0000-0000-0000-000000000002';
select lives_ok($$
  insert into storage.objects (bucket_id, name, owner_id, metadata)
  values ('backpack', 'f6100000-0000-0000-0000-00000000000a/f8100000-0000-0000-0000-000000000012',
    'f6100000-0000-0000-0000-00000000000a', '{"mimetype":"application/pdf","size":1000}')
$$, 'a leftover file does not count towards the 10');

-- Other buckets are untouched: a full Backpack can still post an avatar.
select lives_ok($$
  insert into storage.objects (bucket_id, name, owner_id)
  values ('avatars', 'f6100000-0000-0000-0000-00000000000a/a.jpg', 'f6100000-0000-0000-0000-00000000000a')
$$, 'the limit applies only to the backpack bucket');

-- As the founding member: keeps all 12, can't add a 13th --------------------------------
set local request.jwt.claims to '{"sub":"f6100000-0000-0000-0000-00000000000f","role":"authenticated"}';
select is((select count(*)::int from public.documents), 12, 'a member over the limit keeps every document');
select throws_ok($$
  insert into storage.objects (bucket_id, name, owner_id, metadata)
  values ('backpack', 'f6100000-0000-0000-0000-00000000000f/f8100000-0000-0000-0000-000000000200',
    'f6100000-0000-0000-0000-00000000000f', '{"mimetype":"application/pdf","size":1000}')
$$, '42501', null, 'a member over the limit cannot add another');

select * from finish();
rollback;
