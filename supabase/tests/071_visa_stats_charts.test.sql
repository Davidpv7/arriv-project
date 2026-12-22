-- Visa stats charts: months lodged (shown once 5 members lodged in the month), wait
-- lengths in months, the typical wait by month granted, and the list of subclasses.
begin;
create extension if not exists pgtap with schema extensions;

select plan(16);

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('fd000000-0000-0000-0000-000000000001', 'vc1@test.dev', '{"display_name":"Chart One"}', 'authenticated', 'authenticated'),
  ('fd000000-0000-0000-0000-000000000002', 'vc2@test.dev', '{"display_name":"Chart Two"}', 'authenticated', 'authenticated'),
  ('fd000000-0000-0000-0000-000000000003', 'vc3@test.dev', '{"display_name":"Chart Three"}', 'authenticated', 'authenticated'),
  ('fd000000-0000-0000-0000-000000000004', 'vc4@test.dev', '{"display_name":"Chart Four"}', 'authenticated', 'authenticated'),
  ('fd000000-0000-0000-0000-000000000005', 'vc5@test.dev', '{"display_name":"Chart Five"}', 'authenticated', 'authenticated'),
  ('fd000000-0000-0000-0000-000000000006', 'vc6@test.dev', '{"display_name":"Chart Six"}', 'authenticated', 'authenticated'),
  ('fd000000-0000-0000-0000-00000000000f', 'vcv@test.dev', '{"display_name":"Chart Viewer"}', 'authenticated', 'authenticated');

create temp table today as select
  (now() at time zone 'Australia/Sydney')::date as d,
  date_trunc('month', (now() at time zone 'Australia/Sydney')::date)::date as m0;
grant select on today to authenticated, anon;

-- Month A (two months ago): 3 still waiting, 2 granted today. Five in all.
insert into public.milestones (user_id, kind, title, status, lodged_on, happened_on, visa_subclass, share_stats)
select u, 'visa', 'Visa', st::public.milestone_status, (t.m0 - interval '2 months')::date,
  case when st = 'done' then t.d end, '600', true
from today t, (values
  ('fd000000-0000-0000-0000-000000000001'::uuid, 'upcoming'),
  ('fd000000-0000-0000-0000-000000000002'::uuid, 'upcoming'),
  ('fd000000-0000-0000-0000-000000000003'::uuid, 'upcoming'),
  ('fd000000-0000-0000-0000-000000000004'::uuid, 'done'),
  ('fd000000-0000-0000-0000-000000000005'::uuid, 'done')
) as s(u, st);
-- Month B (three months ago): one person waiting. Not enough for the month to show.
insert into public.milestones (user_id, kind, title, status, lodged_on, visa_subclass, share_stats)
select 'fd000000-0000-0000-0000-000000000006', 'visa', 'Visa', 'upcoming',
  (m0 - interval '3 months')::date, '600', true
from today;
-- Four members share a 601: too few to be listed.
insert into public.milestones (user_id, kind, title, status, lodged_on, visa_subclass, share_stats)
select u, 'visa', 'Visa', 'upcoming', (select m0 from today), '601', true
from (values
  ('fd000000-0000-0000-0000-000000000001'::uuid), ('fd000000-0000-0000-0000-000000000002'::uuid),
  ('fd000000-0000-0000-0000-000000000003'::uuid), ('fd000000-0000-0000-0000-000000000004'::uuid)
) as s(u);

set local role authenticated;
set local request.jwt.claims to '{"sub":"fd000000-0000-0000-0000-00000000000f","role":"authenticated"}';

select is(
  public.get_visa_stats('600') -> 'by_month',
  jsonb_build_array(jsonb_build_object(
    'month', (select to_char(m0 - interval '2 months', 'YYYY-MM') from today),
    'waiting', 3, 'granted', 2
  )),
  'a month with 5 members shows both parts, even when each is under 5'
);
select ok(
  public.get_visa_stats('600') -> 'by_month' @> '[]'::jsonb
    and not (public.get_visa_stats('600') -> 'by_month')::text
      like '%' || (select to_char(m0 - interval '3 months', 'YYYY-MM') from today) || '%',
  'a month with fewer than 5 members is left out'
);
select is(public.get_visa_stats('600') -> 'wait_months', 'null'::jsonb, 'two grants: no wait chart');
select is(public.get_visa_stats('600') -> 'median_by_month', 'null'::jsonb, 'two grants: no trend');
select is(
  (public.get_visa_stats('600') ->> 'waiting')::int, null::int,
  'the old figures keep their own rule: 4 waiting stays hidden'
);

-- Five old stamps: lodged 14 months ago, granted today -----------------------------------
reset role;
insert into public.milestones (user_id, kind, title, status, lodged_on, happened_on, visa_subclass, share_stats)
select u, 'visa', 'Visa', 'done', (t.m0 - interval '14 months')::date, t.d, '600', true
from today t, (values
  ('fd000000-0000-0000-0000-000000000001'::uuid), ('fd000000-0000-0000-0000-000000000002'::uuid),
  ('fd000000-0000-0000-0000-000000000003'::uuid), ('fd000000-0000-0000-0000-000000000005'::uuid),
  ('fd000000-0000-0000-0000-000000000006'::uuid)
) as s(u);

set local role authenticated;
set local request.jwt.claims to '{"sub":"fd000000-0000-0000-0000-00000000000f","role":"authenticated"}';

select is(
  jsonb_array_length(public.get_visa_stats('600') -> 'by_month'), 1,
  'only the last 12 months lodged are listed'
);
select is(jsonb_array_length(public.get_visa_stats('600') -> 'wait_months'), 9, 'nine wait bars');
select is(
  (select sum(v::int)::int from jsonb_array_elements_text(public.get_visa_stats('600') -> 'wait_months') v),
  7, 'the wait bars add up to the grants'
);
select is(
  (public.get_visa_stats('600') -> 'wait_months' ->> 8)::int, 5,
  'waits of 8 months or more share the last bar'
);
select is(jsonb_array_length(public.get_visa_stats('600') -> 'median_by_month'), 12, 'twelve months of trend');
select ok(
  (public.get_visa_stats('600') -> 'median_by_month' -> 11 ->> 'median_days') is not null
    and (public.get_visa_stats('600') -> 'median_by_month' -> 10 ->> 'median_days') is null,
  'this month has a typical wait; a month without 5 grants is null'
);
select ok(
  public.get_visa_stats('600')::text !~ 'fd000000',
  'the totals carry no member ids'
);

-- The list of subclasses ------------------------------------------------------------------
select is(
  (select e -> 'people' from jsonb_array_elements(public.list_visa_stats_subclasses()) e
    where e ->> 'subclass' = '600'),
  '6'::jsonb, 'a subclass 6 members share is listed with its count'
);
select ok(
  not exists (select 1 from jsonb_array_elements(public.list_visa_stats_subclasses()) e
    where e ->> 'subclass' = '601'),
  'a subclass only 4 members share is not listed'
);
select ok(public.list_visa_stats_subclasses()::text !~ 'fd000000', 'the list carries no member ids');

reset role;
set local role anon;
select throws_ok(
  $$ select public.list_visa_stats_subclasses() $$, '42501', null,
  'signed-out visitors cannot list subclasses'
);

select * from finish();
rollback;
