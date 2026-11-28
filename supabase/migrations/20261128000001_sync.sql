-- Spreadsheet sync support.

-- Columns ---------------------------------------------------------------------

alter table public.weeks
  add column max_squat numeric(5, 1) check (max_squat > 0),
  add column max_bench numeric(5, 1) check (max_bench > 0),
  add column max_deadlift numeric(5, 1) check (max_deadlift > 0),
  add column removed_at timestamptz;

alter table public.days
  add column label text,
  add column removed_at timestamptz;

-- Exercises are matched by name, role and occurrence, not row position, so a
-- row inserted in the sheet can't move videos onto a different exercise.
alter table public.exercises
  drop constraint exercises_day_id_position_key,
  add column ordinal int not null default 1 check (ordinal > 0),
  add column percent numeric,
  add column backoff_percent numeric,
  add column rpe_text text,
  add column removed_at timestamptz;

alter table public.exercises
  add constraint exercises_match_key unique (day_id, name, role, ordinal);
create index exercises_day_id on public.exercises (day_id);

-- Maxes move onto weeks (each tab has its own) --------------------------------

update public.weeks w
set max_squat = m.squat, max_bench = m.bench, max_deadlift = m.deadlift
from public.maxes m
where m.block_id = w.block_id;

drop table public.maxes;

-- W4 (2) is not part of the programme ----------------------------------------

delete from public.weeks w
where w.sheet_name = 'W4 (2)'
  and not exists (select 1 from public.days d where d.week_id = w.id);

update public.weeks set position = number
where block_id = (select id from public.blocks where kind = 'cycle' and number = 1);

-- Sync log --------------------------------------------------------------------

create table public.sync_runs (
  id bigint generated always as identity primary key,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  ok boolean,
  trigger text not null check (trigger in ('manual', 'cron')),
  summary jsonb,
  error text
);
create index sync_runs_started_at on public.sync_runs (started_at desc);

alter table public.sync_runs enable row level security;
revoke all on public.sync_runs from anon;
revoke insert, update, delete on public.sync_runs from authenticated;

create policy "lifter reads sync runs"
on public.sync_runs for select to authenticated
using ((select public.app_role()) = 'lifter');

-- Apply a parsed spreadsheet ---------------------------------------------------
-- payload: { "weeks": [ { sheet_name, kind, block_number, week_number,
--   maxes: {squat, bench, deadlift}, days: [ { number, label,
--   exercises: [ { position, name, role, ordinal, weight_kg, weight_raw,
--   percent, backoff_percent, rpe, rpe_text, sets, reps, notes, flagged } ] } ] } ] }
--
-- Runs in one transaction. Rows that left the sheet are deleted only when
-- nothing depends on them; anything with videos, notes or a session RPE is
-- kept and marked removed_at instead. Videos, notes and reviews are never
-- changed.

create function public.sync_apply(payload jsonb)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  w jsonb;
  d jsonb;
  e jsonb;
  v_block_id bigint;
  v_week_id bigint;
  v_day_id bigint;
  v_ex_id bigint;
  v_inserted boolean;
  seen_weeks bigint[] := '{}';
  seen_days bigint[] := '{}';
  seen_ex bigint[] := '{}';
  n_new_blocks int := 0;
  n_new_ex int := 0;
  n_deleted int := 0;
  n_marked int := 0;
  n int;
begin
  if jsonb_array_length(coalesce(payload->'weeks', '[]'::jsonb)) = 0 then
    raise exception 'The spreadsheet has no training weeks; nothing was changed.';
  end if;

  for w in select * from jsonb_array_elements(payload->'weeks') loop
    select id into v_block_id from public.blocks
    where kind = (w->>'kind')::public.block_kind and number = (w->>'block_number')::int;

    if v_block_id is null then
      insert into public.blocks (kind, number, name, sort_order)
      values (
        (w->>'kind')::public.block_kind,
        (w->>'block_number')::int,
        initcap(w->>'kind') || ' ' || (w->>'block_number'),
        (select coalesce(max(sort_order), 0) + 10 from public.blocks)
      )
      returning id into v_block_id;
      n_new_blocks := n_new_blocks + 1;
    end if;

    insert into public.weeks (block_id, sheet_name, number, position,
                              max_squat, max_bench, max_deadlift, removed_at)
    values (
      v_block_id, w->>'sheet_name', (w->>'week_number')::int, (w->>'week_number')::int,
      (w->'maxes'->>'squat')::numeric, (w->'maxes'->>'bench')::numeric,
      (w->'maxes'->>'deadlift')::numeric, null
    )
    on conflict (sheet_name) do update set
      block_id = excluded.block_id,
      number = excluded.number,
      position = excluded.position,
      max_squat = excluded.max_squat,
      max_bench = excluded.max_bench,
      max_deadlift = excluded.max_deadlift,
      removed_at = null
    returning id into v_week_id;
    seen_weeks := seen_weeks || v_week_id;

    for d in select * from jsonb_array_elements(w->'days') loop
      insert into public.days (week_id, number, label, removed_at)
      values (v_week_id, (d->>'number')::int, d->>'label', null)
      on conflict (week_id, number) do update set
        label = excluded.label,
        removed_at = null
      returning id into v_day_id;
      seen_days := seen_days || v_day_id;

      for e in select * from jsonb_array_elements(d->'exercises') loop
        insert into public.exercises (
          day_id, position, name, role, ordinal, weight_kg, weight_raw, percent,
          backoff_percent, rpe, rpe_text, sets, reps, notes, flagged, removed_at
        )
        values (
          v_day_id, (e->>'position')::int, e->>'name',
          (e->>'role')::public.exercise_role, (e->>'ordinal')::int,
          (e->>'weight_kg')::numeric, (e->>'weight_raw')::numeric,
          (e->>'percent')::numeric, (e->>'backoff_percent')::numeric,
          (e->>'rpe')::numeric, e->>'rpe_text', (e->>'sets')::int, e->>'reps',
          e->>'notes', coalesce((e->>'flagged')::boolean, false), null
        )
        on conflict (day_id, name, role, ordinal) do update set
          position = excluded.position,
          weight_kg = excluded.weight_kg,
          weight_raw = excluded.weight_raw,
          percent = excluded.percent,
          backoff_percent = excluded.backoff_percent,
          rpe = excluded.rpe,
          rpe_text = excluded.rpe_text,
          sets = excluded.sets,
          reps = excluded.reps,
          notes = excluded.notes,
          flagged = excluded.flagged,
          removed_at = null
        returning id, (xmax = 0) into v_ex_id, v_inserted;
        seen_ex := seen_ex || v_ex_id;
        if v_inserted then n_new_ex := n_new_ex + 1; end if;
      end loop;
    end loop;
  end loop;

  -- Exercises no longer in the sheet.
  delete from public.exercises x
  where not (x.id = any (seen_ex))
    and not exists (select 1 from public.videos v where v.exercise_id = x.id);
  get diagnostics n = row_count; n_deleted := n_deleted + n;

  update public.exercises set removed_at = now()
  where not (id = any (seen_ex)) and removed_at is null;
  get diagnostics n = row_count; n_marked := n_marked + n;

  -- Days no longer in the sheet.
  delete from public.days d
  where not (d.id = any (seen_days))
    and d.lifter_note is null and d.session_rpe is null
    and not exists (select 1 from public.exercises x where x.day_id = d.id);
  get diagnostics n = row_count; n_deleted := n_deleted + n;

  update public.days set removed_at = now()
  where not (id = any (seen_days)) and removed_at is null;
  get diagnostics n = row_count; n_marked := n_marked + n;

  -- Weeks (tabs) no longer in the sheet.
  delete from public.weeks wk
  where not (wk.id = any (seen_weeks))
    and not wk.is_current
    and not exists (select 1 from public.days d where d.week_id = wk.id);
  get diagnostics n = row_count; n_deleted := n_deleted + n;

  update public.weeks set removed_at = now()
  where not (id = any (seen_weeks)) and removed_at is null;
  get diagnostics n = row_count; n_marked := n_marked + n;

  return jsonb_build_object(
    'weeks', cardinality(seen_weeks),
    'days', cardinality(seen_days),
    'exercises', cardinality(seen_ex),
    'new_exercises', n_new_ex,
    'new_blocks', n_new_blocks,
    'deleted', n_deleted,
    'kept_but_removed', n_marked
  );
end;
$$;

revoke all on function public.sync_apply(jsonb) from public, anon, authenticated;
grant execute on function public.sync_apply(jsonb) to service_role;

-- Public home ignores rows that left the sheet ---------------------------------

create or replace function public.public_home()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with current_week as (
    select w.id, w.number, w.position, w.block_id, b.sort_order, b.name as block_name
    from public.weeks w
    join public.blocks b on b.id = w.block_id
    where w.is_current
  )
  select jsonb_build_object(
    'peak', (
      select jsonb_build_object(
        'name', p.name,
        'bodyweight_kg', p.bodyweight_kg,
        'squat', p.squat_kg,
        'bench', p.bench_kg,
        'deadlift', p.deadlift_kg
      )
      from public.peaks p
      left join public.blocks b on b.id = p.block_id
      where p.squat_kg is not null and p.bench_kg is not null and p.deadlift_kg is not null
      order by p.date desc nulls last, b.sort_order desc nulls last, p.id desc
      limit 1
    ),
    'height_cm', (select height_cm from public.profiles where role = 'lifter'),
    'week', (
      select jsonb_build_object(
        'number', cw.number,
        'block_name', cw.block_name,
        'weeks_in_block', (
          select count(*) from public.weeks w
          where w.block_id = cw.block_id and w.removed_at is null
        ),
        'position_in_block', (
          select count(*) from public.weeks w
          where w.block_id = cw.block_id and w.removed_at is null and w.position <= cw.position
        ),
        'upcoming', coalesce((
          select jsonb_agg(jsonb_build_object('kind', b.kind, 'name', b.name) order by b.sort_order)
          from (
            select * from public.blocks b
            where b.sort_order > cw.sort_order
            order by b.sort_order
            limit 2
          ) b
        ), '[]'::jsonb),
        'days', coalesce((
          select jsonb_agg(
            jsonb_build_object(
              'number', d.number,
              'lifts', (
                select string_agg(e.name, ', ' order by e.position)
                from public.exercises e
                where e.day_id = d.id and e.role = 'top' and e.removed_at is null
              ),
              'total', (
                select count(*) from public.exercises e
                where e.day_id = d.id and e.role in ('top', 'followup') and e.removed_at is null
              ),
              'filmed', (
                select count(distinct e.id) from public.exercises e
                join public.videos v on v.exercise_id = e.id
                where e.day_id = d.id and e.role in ('top', 'followup') and e.removed_at is null
              ),
              'reviewed', (
                select count(distinct e.id) from public.exercises e
                join public.videos v on v.exercise_id = e.id
                join public.reviews r on r.video_id = v.id
                where e.day_id = d.id and e.role in ('top', 'followup') and e.removed_at is null
              )
            )
            order by d.number
          )
          from public.days d
          where d.week_id = cw.id and d.removed_at is null
        ), '[]'::jsonb)
      )
      from current_week cw
    )
  );
$$;
