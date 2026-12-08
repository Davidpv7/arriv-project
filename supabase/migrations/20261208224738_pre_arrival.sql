-- People who haven't moved yet (decided 9 Dec 2026). Arriv is also for people planning
-- to come to Australia, or who have applied for a visa offshore.
--
-- Arrival: no schema change. profiles.arrived_on was already optional and unchecked:
--   a past date = landed that day; a future date = planned arrival (the app counts down
--   and switches to "Day 1" on the day); empty = not in Australia yet, date not known.
-- City: already optional; for people not here yet it's where they're heading.
-- Visa: a stage beside the subclass. Same row, so the same who-can-see-it setting.
--   Empty = not said (everyone before this change had the visa, so the app reads it
--   as "have it").

create type public.visa_status as enum ('granted', 'applied', 'planning');

alter table public.profile_visas add column status public.visa_status;

grant update (status) on public.profile_visas to authenticated;
