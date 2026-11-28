-- Access-rule checks. Run against a LOCAL database only:
--   docker exec -i supabase_db_abdul-lifts psql -U postgres -v ON_ERROR_STOP=1 < supabase/tests/rls_check.sql
-- Everything runs in one transaction and is rolled back. Any FAIL stops the run.

\set QUIET on
begin;

-- Setup (as postgres) -------------------------------------------------------
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-00000000000a', 'lifter@example.test', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000b', 'coach@example.test',  'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000c', 'nobody@example.test', 'authenticated', 'authenticated');

update public.profiles set role = 'lifter', height_cm = 165 where id = '00000000-0000-0000-0000-00000000000a';
update public.profiles set role = 'coach' where id = '00000000-0000-0000-0000-00000000000b';

with d as (
  insert into public.days (week_id, number, lifter_note)
  select id, 1, 'private note' from public.weeks where sheet_name = 'C3W2'
  returning id
)
insert into public.exercises (day_id, position, name, weight_kg, sets, reps, role)
select d.id, p.position, p.name, p.kg, p.sets, p.reps, p.role::public.exercise_role
from d, (values
  (0, 'Squat', 65, 1, '2', 'top'),
  (1, 'Squat', 58.5, 3, '5', 'followup'),
  (2, 'Leg press', null, 3, '10', 'accessory')
) as p (position, name, kg, sets, reps, role);

insert into public.videos (id, exercise_id, r2_key, sent_at)
select v.id::uuid, e.id, v.k, v.sent
from (values
  ('00000000-0000-0000-0000-0000000000f1', 'sent.mp4', now()),
  ('00000000-0000-0000-0000-0000000000f2', 'unsent.mp4', null::timestamptz)
) as v (id, k, sent)
join public.exercises e on e.name = 'Squat' and e.role = 'top';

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

do $$ declare h jsonb := public.public_home();
begin
  if (h->'peak'->>'squat')::numeric <> 85 or (h->>'height_cm')::numeric <> 165 then
    raise exception 'FAIL public_home peak/height: %', h;
  end if;
  if (h->'week'->>'number')::int <> 2 or (h->'week'->>'weeks_in_block')::int <> 6 then
    raise exception 'FAIL public_home week: %', h->'week';
  end if;
  if (h->'week'->'days'->0->>'filmed')::int <> 1 or (h->'week'->'days'->0->>'total')::int <> 2 then
    raise exception 'FAIL public_home day counts: %', h->'week'->'days';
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
  if (select count(*) from public.videos) <> 1 then raise exception 'FAIL coach video count'; end if;
  raise notice 'PASS coach sees only the sent video';
  if (select count(*) from public.exercises) <> 3 then raise exception 'FAIL coach exercise read'; end if;
  raise notice 'PASS coach reads the programme';
end $$;

do $$ declare n int; begin
  update public.exercises set weight_kg = 999;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL coach updated % exercises', n; end if;
  raise notice 'PASS coach cannot edit exercises';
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
  if (select count(*) from public.videos) <> 2 then raise exception 'FAIL lifter video count'; end if;
  raise notice 'PASS lifter sees all videos';
  update public.exercises set notes = 'ok';
  get diagnostics n = row_count;
  if n <> 3 then raise exception 'FAIL lifter updated % exercises', n; end if;
  raise notice 'PASS lifter edits the programme';
end $$;

do $$ begin
  insert into public.reviews (video_id, technique) values ('00000000-0000-0000-0000-0000000000f1', 9);
  raise exception 'FAIL lifter wrote a review';
exception when insufficient_privilege then raise notice 'PASS lifter cannot write reviews';
end $$;

reset role;
rollback;
