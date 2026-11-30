-- Access-rule checks. Run against a LOCAL database only:
--   docker exec -i <local-db-container> psql -U postgres -v ON_ERROR_STOP=1 < supabase/tests/rls_check.sql
-- Everything runs in one transaction and is rolled back. Any FAIL stops the run.
-- Uses its own test block and week, so it works whether or not the sheet is synced.

\set QUIET on
begin;

-- Setup (as postgres) -------------------------------------------------------
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-00000000000a', 'lifter@example.test', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000b', 'coach@example.test',  'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000c', 'nobody@example.test', 'authenticated', 'authenticated');

update public.profiles set role = 'lifter', height_cm = 165 where id = '00000000-0000-0000-0000-00000000000a';
update public.profiles set role = 'coach' where id = '00000000-0000-0000-0000-00000000000b';

update public.weeks set is_current = false where is_current;
insert into public.blocks (kind, number, name, sort_order) values ('cycle', 99, 'Test cycle', 99999);
insert into public.weeks (block_id, sheet_name, number, position, is_current)
select id, 'TEST W2', 2, 2, true from public.blocks where kind = 'cycle' and number = 99;
insert into public.sync_runs (trigger, ok) values ('manual', true);

create temp table test_day on commit drop as
with d as (
  insert into public.days (week_id, number, lifter_note)
  select id, 1, 'private note' from public.weeks where sheet_name = 'TEST W2'
  returning id
)
select id from d;
grant select on test_day to anon, authenticated;

insert into public.exercises (day_id, position, name, weight_kg, sets, reps, role)
select d.id, p.position, p.name, p.kg, p.sets, p.reps, p.role::public.exercise_role
from test_day d, (values
  (0, 'Squat', 65, 1, '2', 'top'),
  (1, 'Squat', 58.5, 3, '5', 'followup'),
  (2, 'Leg press', null, 3, '10', 'accessory')
) as p (position, name, kg, sets, reps, role);

insert into public.videos (id, exercise_id, r2_key, sent_at, uploaded_at)
select v.id::uuid, e.id, v.k, v.sent, v.up
from (values
  ('00000000-0000-0000-0000-0000000000f1', 'sent.mp4', now(), now()),
  ('00000000-0000-0000-0000-0000000000f2', 'unsent.mp4', null::timestamptz, now()),
  -- Sent mid-upload: hidden from the coach until the file is in R2.
  ('00000000-0000-0000-0000-0000000000f3', 'uploading.mp4', now(), null::timestamptz)
) as v (id, k, sent, up)
join public.exercises e on e.day_id = (select id from test_day) and e.name = 'Squat' and e.role = 'top';

-- A meet with one planned attempt and an unsent attempt video.
insert into public.blocks (kind, number, name, sort_order) values ('peak', 99, 'Test peak', 99998);
insert into public.peaks (block_id, name)
select id, 'Test peak' from public.blocks where kind = 'peak' and number = 99;
insert into public.peak_attempts (peak_id, lift, attempt, planned_kg)
select id, 'squat', 1, 70 from public.peaks where name = 'Test peak';
insert into public.videos (id, peak_attempt_id, r2_key, uploaded_at)
select '00000000-0000-0000-0000-0000000000f4', a.id, 'attempt.mp4', now()
from public.peak_attempts a join public.peaks p on p.id = a.peak_id where p.name = 'Test peak';

-- Anonymous -----------------------------------------------------------------
set local role anon;

do $$ begin
  perform count(*) from public.videos;
  raise exception 'FAIL anon read videos';
exception when insufficient_privilege then raise notice 'PASS anon cannot read videos';
end $$;

do $$ begin
  perform count(*) from public.days;
  raise exception 'FAIL anon read days';
exception when insufficient_privilege then raise notice 'PASS anon cannot read days (notes)';
end $$;

do $$ begin
  perform count(*) from public.sync_runs;
  raise exception 'FAIL anon read sync runs';
exception when insufficient_privilege then raise notice 'PASS anon cannot read sync runs';
end $$;

do $$ declare h jsonb := public.public_home();
begin
  if (h->'peak'->>'squat')::numeric <> 85 or (h->>'height_cm')::numeric <> 165 then
    raise exception 'FAIL public_home peak/height: %', h;
  end if;
  if (h->'week'->>'number')::int <> 2 or (h->'week'->>'weeks_in_block')::int <> 1 then
    raise exception 'FAIL public_home week: %', h->'week';
  end if;
  if (h->'week'->'days'->0->>'filmed')::int <> 0 or (h->'week'->'days'->0->>'reviewed')::int <> 0
     or (h->'week'->'days'->0->>'total')::int <> 2 then
    raise exception 'FAIL public_home shows status to anon: %', h->'week'->'days';
  end if;
  if h::text like '%private note%' or h::text like '%.mp4%' or h::text like '%58.5%' then
    raise exception 'FAIL public_home leaks private data: %', h;
  end if;
  raise notice 'PASS anon public_home returns only public fields: %', h;
end $$;

reset role;

-- Coach ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', true);
set local role authenticated;

do $$ begin
  if (public.public_home()->'week'->'days'->0->>'filmed')::int <> 1 then
    raise exception 'FAIL public_home hides counts from signed-in users';
  end if;
  raise notice 'PASS public_home counts for signed-in users only';
end $$;

do $$ begin
  if (select count(*) from public.videos where r2_key in ('sent.mp4', 'unsent.mp4', 'uploading.mp4')) <> 1 then
    raise exception 'FAIL coach video count';
  end if;
  raise notice 'PASS coach sees only the sent, uploaded video';
  if (select count(*) from public.exercises where day_id = (select id from test_day)) <> 3 then
    raise exception 'FAIL coach exercise read';
  end if;
  raise notice 'PASS coach reads the programme';
end $$;

do $$ declare n int; begin
  update public.exercises set weight_kg = 999;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL coach updated % exercises', n; end if;
  raise notice 'PASS coach cannot edit exercises';
end $$;

do $$ begin
  if (select count(*) from public.sync_runs) <> 0 then raise exception 'FAIL coach reads sync runs'; end if;
  raise notice 'PASS coach cannot see sync runs';
end $$;

do $$ begin
  perform public.sync_apply('{"weeks": []}'::jsonb);
  raise exception 'FAIL coach ran sync_apply';
exception when insufficient_privilege then raise notice 'PASS coach cannot run the sync';
end $$;

do $$ begin
  insert into public.videos (r2_key) values ('coach.mp4');
  raise exception 'FAIL coach added a video';
exception when insufficient_privilege then raise notice 'PASS coach cannot add videos';
end $$;

do $$ begin
  insert into public.reviews (video_id, lights, technique)
  values ('00000000-0000-0000-0000-0000000000f1', '{true,true,false}', 7);
  raise notice 'PASS coach reviews a sent video';
end $$;

do $$ begin
  insert into public.reviews (video_id, technique) values ('00000000-0000-0000-0000-0000000000f2', 5);
  raise exception 'FAIL coach reviewed an unsent video';
exception when insufficient_privilege then raise notice 'PASS coach cannot review unsent videos';
end $$;

do $$
declare n int;
begin
  update public.reviews set technique = 8, seen_at = null
  where video_id = '00000000-0000-0000-0000-0000000000f1';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FAIL coach could not edit own review (% rows)', n; end if;
  raise notice 'PASS coach edits own review';
end $$;

do $$ begin
  perform public.mark_reviews_seen(array(select id from public.reviews));
  if exists (select 1 from public.reviews where seen_at is not null) then
    raise exception 'FAIL coach marked a review seen';
  end if;
  raise notice 'PASS coach cannot mark reviews seen';
end $$;

do $$ begin
  insert into public.reviews (video_id, technique) values ('00000000-0000-0000-0000-0000000000f3', 5);
  raise exception 'FAIL coach reviewed a video still uploading';
exception when insufficient_privilege then raise notice 'PASS coach cannot review a video still uploading';
end $$;

do $$ begin
  insert into public.reviews (video_id, coach_id, technique)
  values ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000000a', 5);
  raise exception 'FAIL coach wrote a review as someone else';
exception when insufficient_privilege then raise notice 'PASS coach cannot review as someone else';
end $$;

do $$ begin
  update public.profiles set role = 'lifter' where id = '00000000-0000-0000-0000-00000000000b';
  raise exception 'FAIL coach changed own role';
exception when insufficient_privilege then raise notice 'PASS coach cannot change role';
end $$;

do $$
declare n int;
begin
  if (select count(*) from public.peak_attempts a join public.peaks p on p.id = a.peak_id where p.name = 'Test peak') <> 1 then
    raise exception 'FAIL coach cannot read attempts';
  end if;
  update public.peak_attempts set kg = 1 where planned_kg = 70;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL coach changed an attempt'; end if;
  if exists (select 1 from public.videos where id = '00000000-0000-0000-0000-0000000000f4') then
    raise exception 'FAIL coach sees an unsent attempt video';
  end if;
  raise notice 'PASS coach reads attempts, cannot change them or see unsent attempt videos';
end $$;

reset role;

-- Signed in, no role ----------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', true);
set local role authenticated;

do $$ begin
  if (select count(*) from public.blocks) + (select count(*) from public.videos)
     + (select count(*) from public.profiles) <> 0 then
    raise exception 'FAIL user without a role can read data';
  end if;
  raise notice 'PASS user without a role sees nothing';
end $$;

reset role;

-- Lifter --------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', true);
set local role authenticated;

do $$ declare n int; begin
  if (select count(*) from public.videos where r2_key in ('sent.mp4', 'unsent.mp4', 'uploading.mp4')) <> 3 then
    raise exception 'FAIL lifter video count';
  end if;
  raise notice 'PASS lifter sees all videos, including unfinished uploads';
  if (select count(*) from public.sync_runs) = 0 then raise exception 'FAIL lifter sync runs'; end if;
  raise notice 'PASS lifter reads sync runs';
  update public.exercises set notes = 'ok' where day_id = (select id from test_day);
  get diagnostics n = row_count;
  if n <> 3 then raise exception 'FAIL lifter updated % exercises', n; end if;
  raise notice 'PASS lifter edits the programme';
end $$;

do $$ begin
  perform public.sync_apply('{"weeks": []}'::jsonb);
  raise exception 'FAIL lifter ran sync_apply directly';
exception when insufficient_privilege then raise notice 'PASS lifter cannot call sync_apply directly (server only)';
end $$;

do $$ begin
  insert into public.reviews (video_id, technique) values ('00000000-0000-0000-0000-0000000000f1', 9);
  raise exception 'FAIL lifter wrote a review';
exception when insufficient_privilege then raise notice 'PASS lifter cannot write reviews';
end $$;

do $$
declare n int;
begin
  update public.reviews set technique = 1;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL lifter edited a review'; end if;
  raise notice 'PASS lifter cannot edit reviews';
end $$;

do $$ begin
  perform public.mark_reviews_seen(array(select id from public.reviews));
  if exists (select 1 from public.reviews where seen_at is null) then
    raise exception 'FAIL lifter could not mark reviews seen';
  end if;
  raise notice 'PASS lifter marks reviews seen';
end $$;

do $$ begin
  update public.peak_attempts set kg = 72.5, made = true where planned_kg = 70;
  if (select squat_kg from public.peaks where name = 'Test peak') is distinct from 72.5 then
    raise exception 'FAIL best squat did not follow the made attempt';
  end if;
  update public.peak_attempts set made = false where planned_kg = 70;
  if (select squat_kg from public.peaks where name = 'Test peak') is not null then
    raise exception 'FAIL a missed attempt still counts as a best';
  end if;
  raise notice 'PASS lifter records attempts; bests come only from made attempts';
end $$;

reset role;
rollback;
