-- Google and Apple sign-in: a new account's name never comes from its email address.
-- Apple often sends no name, and the old fallback would have shown the part of the email
-- before the @ publicly, in the name and the handle. Now it's "Traveller" until the person
-- types a name in step 1 of onboarding. Same as the handle_rules version otherwise.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  name text;
  base text;
  candidate text;
begin
  name := left(coalesce(
    nullif(btrim(meta ->> 'display_name'), ''),
    nullif(btrim(meta ->> 'full_name'), ''),
    nullif(btrim(meta ->> 'name'), ''),
    'Traveller'
  ), 50);

  base := left(regexp_replace(lower(extensions.unaccent(name)), '[^a-z0-9_]', '', 'g'), 15);
  if char_length(base) < 3 then
    base := 'traveller';
  end if;

  candidate := base;
  while private.is_reserved_handle(candidate)
    or exists (select 1 from public.profiles where handle = candidate::extensions.citext) loop
    candidate := base || (1000 + floor(random() * 9000))::int::text;
  end loop;

  insert into public.profiles (id, handle, display_name)
  values (new.id, candidate, name);

  insert into public.profile_visas (user_id) values (new.id);

  return new;
end;
$$;
