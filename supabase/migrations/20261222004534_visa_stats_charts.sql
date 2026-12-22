-- Visa stats charts (22 Dec 2026): more to draw, and the 5-person rule per month.
--
-- get_visa_stats() keeps every key it had (older app versions still read them) and
-- adds three, for the charts:
--   by_month         the last 12 months lodged, oldest first: how many are still waiting
--                    and how many were granted. A month shows only when at least 5 members
--                    lodged in it; then both parts show, whatever the mix.
--   wait_months      how long grants in the last 180 days took, in whole months: nine
--                    bars (0, 1, ... 7, 8 or more). Shown when at least 5 grants count.
--   median_by_month  the typical (median) wait in days, by month granted, for the last
--                    12 months, oldest first. A month with fewer than 5 grants is null.
--
-- list_visa_stats_subclasses() lists the subclasses that 5 or more members share, so the
-- screen can offer them. Smaller ones aren't listed (anyone can still type a subclass).
--
-- As before: only opted-in stamps, totals only, no ids or single dates, signed-in only.

create or replace function public.get_visa_stats(p_subclass text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with params as (
    select 5 as min_group, (now() at time zone 'Australia/Sydney')::date as today
  ),
  shared as (
    select m.status, m.lodged_on, m.happened_on
    from public.milestones m
    where m.share_stats
      and m.kind = 'visa'
      and m.visa_subclass = p_subclass
      and m.lodged_on is not null
  ),
  waiting as (
    select lodged_on from shared where status = 'upcoming'
  ),
  grants as (
    select lodged_on, happened_on, happened_on - lodged_on as wait_days
    from shared
    where status = 'done'
  ),
  recent as (
    select g.wait_days from grants g, params p where g.happened_on > p.today - 180
  ),
  waits as (
    select
      count(*) as n,
      percentile_cont(0.25) within group (order by wait_days) as p25,
      percentile_cont(0.5) within group (order by wait_days) as median,
      percentile_cont(0.75) within group (order by wait_days) as p75
    from recent
  ),
  weeks as (
    -- The last 12 weeks, oldest first; week 0 ends today.
    select w.i, count(g.happened_on) as n
    from params p
    cross join generate_series(11, 0, -1) as w(i)
    left join grants g
      on g.happened_on > p.today - 7 * (w.i + 1) and g.happened_on <= p.today - 7 * w.i
    group by w.i
  ),
  months as (
    select to_char(date_trunc('month', lodged_on), 'YYYY-MM') as month, count(*) as n
    from waiting
    group by 1
  ),
  -- The last 12 calendar months, this one included, oldest first.
  last12 as (
    select m::date as month_start
    from params p,
      generate_series(
        date_trunc('month', p.today) - interval '11 months',
        date_trunc('month', p.today),
        interval '1 month'
      ) as m
  ),
  lodged as (
    select
      l.month_start,
      count(s.lodged_on) filter (where s.status = 'upcoming') as waiting,
      count(s.lodged_on) filter (where s.status = 'done') as granted
    from last12 l
    left join shared s on date_trunc('month', s.lodged_on)::date = l.month_start
    group by l.month_start
  ),
  bins as (
    select b.i, count(r.wait_days) as n
    from generate_series(0, 8) as b(i)
    left join recent r on least(floor(r.wait_days / 30.44)::int, 8) = b.i
    group by b.i
  ),
  granted_months as (
    select
      l.month_start,
      count(g.wait_days) as n,
      percentile_cont(0.5) within group (order by g.wait_days) as median
    from last12 l
    left join grants g on date_trunc('month', g.happened_on)::date = l.month_start
    group by l.month_start
  )
  select jsonb_build_object(
    'subclass', p_subclass,
    'min_group', p.min_group,
    'waiting', (select case when count(*) >= p.min_group then count(*) end from waiting),
    'granted_7d', (
      select case when count(*) >= p.min_group then count(*) end
      from grants where happened_on > p.today - 7
    ),
    'granted_30d', (
      select case when count(*) >= p.min_group then count(*) end
      from grants where happened_on > p.today - 30
    ),
    'wait_days', (
      select case when w.n >= p.min_group then jsonb_build_object(
        'people', w.n,
        'p25', round(w.p25::numeric),
        'median', round(w.median::numeric),
        'p75', round(w.p75::numeric)
      ) end
      from waits w
    ),
    -- Grant days alone don't reveal anyone's wait, so the chart shows once the
    -- 12 weeks hold at least 5 grants in total.
    'weekly_grants', (
      select case when sum(n) >= p.min_group then jsonb_agg(n order by i desc) end from weeks
    ),
    'waiting_by_month', (
      select coalesce(jsonb_agg(jsonb_build_object('month', month, 'people', n) order by month), '[]'::jsonb)
      from months where n >= p.min_group
    ),
    'by_month', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'month', to_char(month_start, 'YYYY-MM'),
        'waiting', waiting,
        'granted', granted
      ) order by month_start), '[]'::jsonb)
      from lodged where waiting + granted >= p.min_group
    ),
    'wait_months', (
      select case when sum(n) >= p.min_group then jsonb_agg(n order by i) end from bins
    ),
    'median_by_month', (
      select case when bool_or(n >= p.min_group) then jsonb_agg(jsonb_build_object(
        'month', to_char(month_start, 'YYYY-MM'),
        'median_days', case when n >= p.min_group then round(median::numeric) end
      ) order by month_start) end
      from granted_months
    )
  )
  from params p
  where p_subclass ~ '^[0-9]{3}$';
$$;

revoke all on function public.get_visa_stats(text) from public, anon;
grant execute on function public.get_visa_stats(text) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Subclasses that 5 or more members share, most shared first.
-- ---------------------------------------------------------------------------
create function public.list_visa_stats_subclasses()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('subclass', subclass, 'people', people)
    order by people desc, subclass), '[]'::jsonb)
  from (
    select m.visa_subclass as subclass, count(distinct m.user_id) as people
    from public.milestones m
    where m.share_stats
      and m.kind = 'visa'
      and m.lodged_on is not null
      and m.visa_subclass ~ '^[0-9]{3}$'
    group by m.visa_subclass
    having count(distinct m.user_id) >= 5
  ) s;
$$;

revoke all on function public.list_visa_stats_subclasses() from public, anon;
grant execute on function public.list_visa_stats_subclasses() to authenticated, service_role;
