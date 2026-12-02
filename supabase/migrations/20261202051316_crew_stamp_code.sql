-- A crew's stamp code, chosen by its creator: 1–3 capital letters or digits ("TAS"),
-- or one flag (two regional indicator symbols, e.g. 🇨🇴). Null = the app works one out
-- from the crew (visa subclass, airport code, language…).

create function private.stamp_code_ok(code text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select (code ~ '^[A-Z0-9]{1,3}$' or code ~ '^[\U0001F1E6-\U0001F1FF]{2}$')
    -- Obvious slurs and swearing. Keep in sync with BLOCKED_STAMP_CODES in the app.
    and code not in (
      'ASS', 'CUM', 'DIK', 'DIC', 'COC', 'COK', 'FAG', 'FCK', 'FUC', 'FUK', 'FKU',
      'KKK', 'NIG', 'NGR', 'SEX', 'TIT', 'TWT', 'WTF', 'XXX', 'SS', '88', 'H8', 'NAZ'
    );
$$;

alter table public.communities
  add column stamp_code text check (private.stamp_code_ok(stamp_code));

-- Creators set it; owners and moderators may change it (the existing update policy).
grant insert (stamp_code), update (stamp_code) on public.communities to authenticated;

-- The check runs as whoever writes the row.
revoke all on function private.stamp_code_ok(text) from public;
grant execute on function private.stamp_code_ok(text) to authenticated, service_role;
