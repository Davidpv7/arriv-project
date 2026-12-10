-- Owner dashboard (decided 10 Dec 2026): totals for admins. Never anyone's messages,
-- documents, notes or visa details, and never who did what.
-- Days are Sydney days. The store reviewer's account is left out of every people count.

-- Members who count: everyone except the store reviewer.
create function private.counted_members()
returns table (id uuid, created_at timestamptz, provider text)
language sql stable security definer set search_path = ''
as $$
  select u.id, u.created_at, coalesce(u.raw_app_meta_data ->> 'provider', 'email')
  from auth.users u
  where u.email is distinct from 'review@arrivsocial.com';
$$;

-- How many members used Arriv since a moment. An estimate: it reads when the app last
-- refreshed a sign-in (about hourly while in use). Signing out removes the session.
create function private.active_members_since(p_since timestamptz)
returns integer
language sql stable security definer set search_path = ''
as $$
  select count(distinct s.user_id)::int
  from auth.sessions s
  join private.counted_members() m on m.id = s.user_id
  -- refreshed_at has no time zone; Supabase Auth writes it in UTC.
  where greatest(s.created_at, s.refreshed_at at time zone 'UTC') >= p_since;
$$;

-- One number per day, no names, so the dashboard can show a trend. In `private`, so no
-- API role can reach it; the dashboard function reads it.
create table private.daily_active_members (
  day date primary key,
  members integer not null check (members >= 0)
);
alter table private.daily_active_members enable row level security;

-- Runs hourly. Keeps the day's highest count, because a sign-out lowers the live one.
create function private.record_daily_active()
returns void
language sql security definer set search_path = ''
as $$
  insert into private.daily_active_members as d (day, members)
  select t.day, private.active_members_since(t.day::timestamp at time zone 'Australia/Sydney')
  from (select (now() at time zone 'Australia/Sydney')::date as day) t
  on conflict (day) do update set members = greatest(d.members, excluded.members);
$$;

create function public.get_admin_dashboard()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  today date := (now() at time zone 'Australia/Sydney')::date;
  today_start timestamptz := today::timestamp at time zone 'Australia/Sydney';
  week_start timestamptz := now() - interval '7 days';
  prev_start timestamptz := now() - interval '14 days';
begin
  if not private.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'members', (
      select jsonb_build_object(
        'total', count(*),
        'today', count(*) filter (where m.created_at >= today_start),
        'week', count(*) filter (where m.created_at >= week_start),
        'month', count(*) filter (where m.created_at >= now() - interval '30 days'),
        'onboarded', count(*) filter (where p.onboarded_at is not null),
        'email', count(*) filter (where m.provider = 'email'),
        'google', count(*) filter (where m.provider = 'google'),
        'apple', count(*) filter (where m.provider = 'apple')
      )
      from private.counted_members() m
      join public.profiles p on p.id = m.id
    ),
    'signups', (
      select jsonb_agg(jsonb_build_object('day', d.day, 'count', coalesce(s.n, 0)) order by d.day)
      from (select today - i as day from generate_series(0, 29) as i) d
      left join (
        select (m.created_at at time zone 'Australia/Sydney')::date as day, count(*) as n
        from private.counted_members() m group by 1
      ) s using (day)
    ),
    'active', jsonb_build_object(
      'day', private.active_members_since(now() - interval '1 day'),
      'week', private.active_members_since(week_start),
      'month', private.active_members_since(now() - interval '30 days')
    ),
    -- null = not recorded (before this existed).
    'daily_active', (
      select jsonb_agg(jsonb_build_object('day', d.day, 'count', a.members) order by d.day)
      from (select today - i as day from generate_series(0, 29) as i) d
      left join private.daily_active_members a using (day)
    ),
    'push', (
      select jsonb_build_object(
        'ios', count(distinct t.user_id) filter (where t.platform = 'ios'),
        'android', count(distinct t.user_id) filter (where t.platform = 'android')
      )
      from public.push_tokens t join private.counted_members() m on m.id = t.user_id
    ),
    'activity', jsonb_build_object(
      'posts', (
        select jsonb_build_object(
          'week', count(*) filter (where created_at >= week_start),
          'previous', count(*) filter (where created_at < week_start))
        from public.posts where deleted_at is null and created_at >= prev_start),
      'comments', (
        select jsonb_build_object(
          'week', count(*) filter (where created_at >= week_start),
          'previous', count(*) filter (where created_at < week_start))
        from public.comments where deleted_at is null and created_at >= prev_start),
      'crews', (
        select jsonb_build_object(
          'week', count(*) filter (where created_at >= week_start),
          'previous', count(*) filter (where created_at < week_start))
        from public.communities where created_at >= prev_start),
      'messages', (
        select jsonb_build_object(
          'week', count(*) filter (where created_at >= week_start),
          'previous', count(*) filter (where created_at < week_start))
        from public.messages where deleted_at is null and created_at >= prev_start)
    ),
    -- Posts and comments in the last 30 days.
    'top_crews', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'name', x.name, 'slug', x.slug, 'count', x.n) order by x.n desc, x.name), '[]'::jsonb)
      from (
        select c.name, c.slug, count(*) as n
        from public.communities c
        join (
          select p.community_id from public.posts p
          where p.deleted_at is null and p.created_at >= now() - interval '30 days'
          union all
          select p.community_id from public.comments k join public.posts p on p.id = k.post_id
          where k.deleted_at is null and p.deleted_at is null
            and k.created_at >= now() - interval '30 days'
        ) a on a.community_id = c.id
        group by c.id order by n desc, c.name limit 5
      ) x
    ),
    'top_countries', (
      select coalesce(jsonb_agg(jsonb_build_object('label', x.label, 'count', x.n)
        order by x.n desc, x.label), '[]'::jsonb)
      from (
        select p.origin_country::text as label, count(*) as n
        from public.profiles p join private.counted_members() m on m.id = p.id
        where p.origin_country is not null
        group by 1 order by n desc, label limit 5
      ) x
    ),
    'top_cities', (
      select coalesce(jsonb_agg(jsonb_build_object('label', x.label, 'count', x.n)
        order by x.n desc, x.label), '[]'::jsonb)
      from (
        select min(btrim(p.city)) as label, count(*) as n
        from public.profiles p join private.counted_members() m on m.id = p.id
        where btrim(coalesce(p.city, '')) <> ''
        group by lower(btrim(p.city)) order by n desc, label limit 5
      ) x
    ),
    'open_reports', (select count(*) from public.reports where status = 'open')
  );
end;
$$;

revoke all on function private.counted_members() from public, anon, authenticated;
revoke all on function private.active_members_since(timestamptz) from public, anon, authenticated;
revoke all on function private.record_daily_active() from public, anon, authenticated;
revoke all on function public.get_admin_dashboard() from public, anon;
grant execute on function public.get_admin_dashboard() to authenticated;

select private.record_daily_active();
select cron.schedule('daily-active-members', '55 * * * *', 'select private.record_daily_active()');
