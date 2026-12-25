-- Free Backpack limit: 10 documents each (decided 25 Dec 2026, before the 1 Jan launch push).
-- Founding members keep what they have: anyone already over 10 keeps every document, but
-- can't add another until they're under the limit. A paid plan may raise it later.
--
-- Two checks, both in the database so an old or edited app can't skip them:
--   * documents: the 11th row is refused (errcode 54000, which the app explains);
--   * backpack bucket: no new file once you hold 10 documents, so files can't pile up
--     without rows. It counts documents, not files: a file left behind by a failed delete
--     must never make a Backpack look full. A looser cap of 20 files stops anyone filling
--     storage with files that never become documents.

create function private.backpack_has_room(p_owner uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select count(*) from public.documents d where d.owner_id = p_owner) < 10
    and (
      select count(*) from storage.objects o
      where o.bucket_id = 'backpack' and o.name like p_owner::text || '/%'
    ) < 20;
$$;

revoke all on function private.backpack_has_room(uuid) from public;
grant execute on function private.backpack_has_room(uuid) to authenticated, service_role;

-- Restrictive: applies on top of "backpack: owner uploads". Other buckets are untouched.
create policy "backpack: room for one more"
  on storage.objects as restrictive for insert to authenticated
  with check (bucket_id <> 'backpack' or private.backpack_has_room((select auth.uid())));

create function private.documents_cap()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- One add at a time per Backpack, so two uploads at once can't both take the last place.
  perform pg_advisory_xact_lock(hashtextextended('documents_cap:' || new.owner_id::text, 0));
  if (select count(*) from public.documents where owner_id = new.owner_id) >= 10 then
    raise exception 'Your Backpack is full' using errcode = '54000';
  end if;
  return new;
end;
$$;

-- Runs before documents_from_storage (triggers fire in name order).
create trigger documents_cap
  before insert on public.documents
  for each row execute function private.documents_cap();
