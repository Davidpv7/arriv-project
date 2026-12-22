-- Visa stats by occupation: the occupation list, the occupation on a stamp (owner-only,
-- skilled visas only, a second opt-in), totals per occupation (5 or more), and the
-- occupation on a journey update (only when the author ticks it).
begin;
create extension if not exists pgtap with schema extensions;

select plan(22);

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('fe000000-0000-0000-0000-000000000001', 'oc1@test.dev', '{"display_name":"Occ One"}', 'authenticated', 'authenticated'),
  ('fe000000-0000-0000-0000-000000000002', 'oc2@test.dev', '{"display_name":"Occ Two"}', 'authenticated', 'authenticated'),
  ('fe000000-0000-0000-0000-000000000003', 'oc3@test.dev', '{"display_name":"Occ Three"}', 'authenticated', 'authenticated'),
  ('fe000000-0000-0000-0000-000000000004', 'oc4@test.dev', '{"display_name":"Occ Four"}', 'authenticated', 'authenticated'),
  ('fe000000-0000-0000-0000-000000000005', 'oc5@test.dev', '{"display_name":"Occ Five"}', 'authenticated', 'authenticated'),
  ('fe000000-0000-0000-0000-000000000006', 'oc6@test.dev', '{"display_name":"Occ Six"}', 'authenticated', 'authenticated'),
  ('fe000000-0000-0000-0000-00000000000f', 'ocv@test.dev', '{"display_name":"Occ Viewer"}', 'authenticated', 'authenticated');

create temp table today as select (now() at time zone 'Australia/Sydney')::date as d;
grant select on today to authenticated, anon;

-- The list ---------------------------------------------------------------------------------
select ok(not has_table_privilege('anon', 'public.occupations', 'select'), 'signed-out visitors cannot read the occupation list');
select ok(not has_table_privilege('authenticated', 'public.occupations', 'insert')
  and not has_table_privilege('authenticated', 'public.occupations', 'update')
  and not has_table_privilege('authenticated', 'public.occupations', 'delete'),
  'members cannot change the occupation list');

set local role authenticated;
set local request.jwt.claims to '{"sub":"fe000000-0000-0000-0000-00000000000f","role":"authenticated"}';
select ok((select count(*) from public.occupations) > 1000, 'members can read the whole occupation list');
select is((select title from public.occupations where code = '254412'), 'Registered Nurse (Aged Care)',
  'ANZSCO codes and titles are loaded');

-- The occupation on a stamp ------------------------------------------------------------------
set local request.jwt.claims to '{"sub":"fe000000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$
  insert into public.milestones (user_id, kind, title, status, lodged_on, visa_subclass, occupation_code)
  values ('fe000000-0000-0000-0000-000000000001', 'visa', 'Student', 'upcoming', '2026-01-05', '500', '254412')
$$, '23514', null, 'a non-skilled visa cannot carry an occupation');
select throws_ok($$
  insert into public.milestones (user_id, kind, title, status, lodged_on, visa_subclass, occupation_code)
  values ('fe000000-0000-0000-0000-000000000001', 'visa', 'Nurse', 'upcoming', '2026-01-05', '190', '000000')
$$, '23503', null, 'an occupation must be on the official list');
select throws_ok($$
  insert into public.milestones (user_id, kind, title, status, lodged_on, visa_subclass, occupation_code, share_occupation)
  values ('fe000000-0000-0000-0000-000000000001', 'visa', 'Nurse', 'upcoming', '2026-01-05', '190', '254412', true)
$$, '23514', null, 'counting the occupation needs the stamp counted too');
select lives_ok($$
  insert into public.milestones (id, user_id, kind, title, status, lodged_on, visa_subclass, share_stats, occupation_code, share_occupation)
  values ('fe100000-0000-0000-0000-000000000001', 'fe000000-0000-0000-0000-000000000001', 'visa', 'Nurse', 'upcoming',
    '2026-01-05', '190', true, '254412', true)
$$, 'the owner can add an occupation to a skilled visa stamp and count it');

set local request.jwt.claims to '{"sub":"fe000000-0000-0000-0000-00000000000f","role":"authenticated"}';
select is((select count(*)::int from public.milestones where id = 'fe100000-0000-0000-0000-000000000001'), 0,
  'nobody else can read the stamp or its occupation');
with u as (
  update public.milestones set occupation_code = '261313'
  where id = 'fe100000-0000-0000-0000-000000000001' returning 1
)
select is(count(*)::int, 0, 'nobody else can change the occupation') from u;

-- Totals per occupation ----------------------------------------------------------------------
reset role;
-- Nurses on a 190: three more waiting, two granted today. Five in all with the one above.
insert into public.milestones (user_id, kind, title, status, lodged_on, happened_on, visa_subclass, share_stats, occupation_code, share_occupation)
select u, 'visa', 'Nurse', st::public.milestone_status, t.d - 120, case when st = 'done' then t.d end,
  '190', true, '254412', true
from today t, (values
  ('fe000000-0000-0000-0000-000000000002'::uuid, 'upcoming'),
  ('fe000000-0000-0000-0000-000000000003'::uuid, 'upcoming'),
  ('fe000000-0000-0000-0000-000000000004'::uuid, 'done'),
  ('fe000000-0000-0000-0000-000000000005'::uuid, 'done')
) as s(u, st);
-- Four software engineers on a 190: too few to list.
insert into public.milestones (user_id, kind, title, status, lodged_on, visa_subclass, share_stats, occupation_code, share_occupation)
select u, 'visa', 'Engineer', 'upcoming', (select d - 30 from today), '190', true, '261313', true
from (values
  ('fe000000-0000-0000-0000-000000000001'::uuid), ('fe000000-0000-0000-0000-000000000002'::uuid),
  ('fe000000-0000-0000-0000-000000000003'::uuid), ('fe000000-0000-0000-0000-000000000004'::uuid)
) as s(u);
-- A fifth engineer who counts the stamp but not the occupation.
insert into public.milestones (user_id, kind, title, status, lodged_on, visa_subclass, share_stats, occupation_code)
select 'fe000000-0000-0000-0000-000000000006', 'visa', 'Engineer', 'upcoming', d - 30, '190', true, '261313'
from today;

set local role authenticated;
set local request.jwt.claims to '{"sub":"fe000000-0000-0000-0000-00000000000f","role":"authenticated"}';

select is(
  public.get_visa_occupation_stats('190') -> 'occupations',
  jsonb_build_array(jsonb_build_object(
    'code', '254412', 'title', 'Registered Nurse (Aged Care)',
    'people', 5, 'waiting', 3, 'granted', 2, 'wait_days', null
  )),
  'an occupation with 5 shared stamps is listed, both parts shown; no wait until 5 grants'
);
select ok(
  (public.get_visa_occupation_stats('190') -> 'occupations')::text not like '%261313%',
  'an occupation with fewer than 5 counted is left out (an occupation kept private does not count)'
);
select is(public.get_visa_occupation_stats('190') -> 'all', 'null'::jsonb, 'two grants on the visa: no comparison yet');
select is(public.get_visa_occupation_stats('500'), null::jsonb, 'non-skilled visas have no occupation stats');

-- Three more nurse grants (waits 60, 90 and 150 days) ------------------------------------------
reset role;
insert into public.milestones (user_id, kind, title, status, lodged_on, happened_on, visa_subclass, share_stats, occupation_code, share_occupation)
select u, 'visa', 'Nurse', 'done', t.d - w, t.d, '190', true, '254412', true
from today t, (values
  ('fe000000-0000-0000-0000-000000000001'::uuid, 60),
  ('fe000000-0000-0000-0000-000000000002'::uuid, 90),
  ('fe000000-0000-0000-0000-000000000006'::uuid, 150)
) as s(u, w);
-- A grant from two years ago doesn't count.
insert into public.milestones (user_id, kind, title, status, lodged_on, happened_on, visa_subclass, share_stats, occupation_code, share_occupation)
select 'fe000000-0000-0000-0000-000000000003', 'visa', 'Nurse', 'done', d - 900, d - 730, '190', true, '254412', true
from today;

set local role authenticated;
set local request.jwt.claims to '{"sub":"fe000000-0000-0000-0000-00000000000f","role":"authenticated"}';

select is(
  public.get_visa_occupation_stats('190') -> 'occupations' -> 0 -> 'wait_days',
  '{"p25": 90, "median": 120, "p75": 120}'::jsonb,
  'five grants in 12 months: the typical wait shows, with its middle half'
);
select is((public.get_visa_occupation_stats('190') -> 'occupations' -> 0 ->> 'people')::int, 8,
  'only stamps waiting now or granted in the last 12 months count');
select is(public.get_visa_occupation_stats('190') -> 'all' ->> 'median', '120',
  'the comparison with every shared 190 grant shows once there are 5');

reset role;
set local role anon;
select throws_ok($$ select public.get_visa_occupation_stats('190') $$, '42501', null,
  'signed-out visitors cannot read occupation stats');

-- On a journey update --------------------------------------------------------------------------
reset role;
insert into public.milestones (id, user_id, kind, title, status, lodged_on, happened_on, visa_subclass, occupation_code)
select 'fe100000-0000-0000-0000-000000000002', 'fe000000-0000-0000-0000-000000000004', 'visa', 'Granted', 'done',
  d - 100, d, '190', '254412'
from today;
insert into public.milestones (id, user_id, kind, title, status, happened_on, visa_subclass)
select 'fe100000-0000-0000-0000-000000000003', 'fe000000-0000-0000-0000-000000000004', 'visa', 'Student', 'done', d, '500'
from today;

set local role authenticated;
set local request.jwt.claims to '{"sub":"fe000000-0000-0000-0000-000000000004","role":"authenticated"}';
insert into public.posts (id, author_id, kind, body, milestone_id)
values ('fe200000-0000-0000-0000-000000000001', 'fe000000-0000-0000-0000-000000000004', 'journey_update', 'Granted!',
  'fe100000-0000-0000-0000-000000000002');
insert into public.posts (id, author_id, kind, body, milestone_id, show_occupation)
values ('fe200000-0000-0000-0000-000000000002', 'fe000000-0000-0000-0000-000000000004', 'journey_update', 'Granted, nurse!',
  'fe100000-0000-0000-0000-000000000002', true);
insert into public.posts (id, author_id, kind, body, milestone_id, show_occupation)
values ('fe200000-0000-0000-0000-000000000003', 'fe000000-0000-0000-0000-000000000004', 'journey_update', 'Student!',
  'fe100000-0000-0000-0000-000000000003', true);

select ok(
  not ((select stamp from public.posts where id = 'fe200000-0000-0000-0000-000000000001') ? 'occupation_code'),
  'a journey update leaves the occupation off unless the author ticks it'
);
select is(
  (select stamp - 'happened_on' from public.posts where id = 'fe200000-0000-0000-0000-000000000002'),
  '{"kind": "visa", "title": "Granted", "visa_subclass": "190", "place": null,
    "occupation_code": "254412", "occupation": "Registered Nurse (Aged Care)"}'::jsonb,
  'ticked, the post carries the stamp''s occupation'
);
select is((select show_occupation from public.posts where id = 'fe200000-0000-0000-0000-000000000003'), false,
  'a stamp with no occupation shows none, even when ticked');
select throws_ok($$
  update public.posts set show_occupation = true where id = 'fe200000-0000-0000-0000-000000000001'
$$, '42501', null, 'the choice is made when posting; the app cannot change it later');

select * from finish();
rollback;
