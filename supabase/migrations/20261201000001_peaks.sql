-- Peaks: Wasiq plans the attempts in the sheet (tabs P1, P2 ...), Abdul records
-- what happened (kg taken, three lights with red reasons, a video). The heaviest
-- good lift per lift becomes the peak's best, which the public home shows.

alter table public.peak_attempts
  add column planned_kg numeric(5, 1) check (planned_kg > 0),
  -- Backup choices for the 3rd, e.g. 85/95/105/115 -> 3rd is 105, backup 115.
  add column planned_alt_kg numeric[] not null default '{}',
  add column planned_raw text,
  add column flagged boolean not null default false,
  -- One reason per light (left, head, right); null for white or unknown.
  add column red_reasons text[] check (red_reasons is null or cardinality(red_reasons) = 3),
  add column removed_at timestamptz,
  alter column kg drop not null;

update public.peak_attempts
set red_reasons = array[null, null, red_reason]
where red_reason is not null;
alter table public.peak_attempts drop column red_reason;

alter table public.peaks add column notes text[] not null default '{}';

-- An attempt video knows its attempt from the moment the upload starts, so the
-- upload can finish (and replace an older video) without the phone saying again.
-- peak_attempts.video_id stays "the" video shown for the attempt.
alter table public.videos
  add column peak_attempt_id bigint references public.peak_attempts (id) on delete set null;
create index videos_peak_attempt_id on public.videos (peak_attempt_id);

-- Bests follow the attempts --------------------------------------------------------
-- A lift's best is its heaviest good lift (2 or 3 white). With no judged good lift,
-- the stored best stays (Peak 1's bests were entered before attempts existed).

create function public.peak_bests()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_peak bigint := coalesce(new.peak_id, old.peak_id);
  v_lift public.lift := coalesce(new.lift, old.lift);
  v_best numeric;
begin
  select max(kg) into v_best
  from public.peak_attempts
  where peak_id = v_peak and lift = v_lift and removed_at is null
    and kg is not null and lights is not null
    and (select count(*) from unnest(lights) as l where l) >= 2;

  if v_best is not null then
    update public.peaks set
      squat_kg = case when v_lift = 'squat' then v_best else squat_kg end,
      bench_kg = case when v_lift = 'bench' then v_best else bench_kg end,
      deadlift_kg = case when v_lift = 'deadlift' then v_best else deadlift_kg end
    where id = v_peak;
  end if;
  return null;
end;
$$;

create trigger peak_bests
after insert or update of kg, lights, removed_at or delete on public.peak_attempts
for each row execute function public.peak_bests();

-- Sync reads peak tabs too -------------------------------------------------------
-- payload gains: "peaks": [ { sheet_name, peak_number, notes: [text],
--   attempts: [ { lift, attempt, planned_kg, planned_alt_kg: [n], planned_raw, flagged } ] } ]

create or replace function public.sync_apply(payload jsonb)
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
  p jsonb;
  a jsonb;
  v_peak_id bigint;
  v_att_id bigint;
  seen_peaks bigint[] := '{}';
  seen_att bigint[] := '{}';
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

  -- Peak tabs (P1, Peak 2): Wasiq's planned attempts and notes. Only the plan is
  -- written; Abdul's results (kg taken, lights, reasons, video) are never touched.
  for p in select * from jsonb_array_elements(coalesce(payload->'peaks', '[]'::jsonb)) loop
    select id into v_block_id from public.blocks
    where kind = 'peak' and number = (p->>'peak_number')::int;
    if v_block_id is null then
      insert into public.blocks (kind, number, name, sort_order)
      values ('peak', (p->>'peak_number')::int, 'Peak ' || (p->>'peak_number'),
              (select coalesce(max(sort_order), 0) + 10 from public.blocks))
      returning id into v_block_id;
      n_new_blocks := n_new_blocks + 1;
    end if;

    select id into v_peak_id from public.peaks where block_id = v_block_id;
    if v_peak_id is null then
      insert into public.peaks (block_id, name)
      values (v_block_id, 'Peak ' || (p->>'peak_number'))
      on conflict (name) do update set block_id = excluded.block_id
      returning id into v_peak_id;
    end if;
    seen_peaks := seen_peaks || v_peak_id;

    update public.peaks
    set notes = coalesce(array(select jsonb_array_elements_text(p->'notes')), '{}')
    where id = v_peak_id;

    for a in select * from jsonb_array_elements(coalesce(p->'attempts', '[]'::jsonb)) loop
      insert into public.peak_attempts (
        peak_id, lift, attempt, planned_kg, planned_alt_kg, planned_raw, flagged, removed_at
      )
      values (
        v_peak_id, (a->>'lift')::public.lift, (a->>'attempt')::smallint,
        (a->>'planned_kg')::numeric,
        coalesce(array(select (jsonb_array_elements_text(a->'planned_alt_kg'))::numeric), '{}'),
        a->>'planned_raw', coalesce((a->>'flagged')::boolean, false), null
      )
      on conflict (peak_id, lift, attempt) do update set
        planned_kg = excluded.planned_kg,
        planned_alt_kg = excluded.planned_alt_kg,
        planned_raw = excluded.planned_raw,
        flagged = excluded.flagged,
        removed_at = null
      returning id into v_att_id;
      seen_att := seen_att || v_att_id;
    end loop;
  end loop;

  -- Attempts gone from a peak tab that's still in the sheet. A peak whose tab is
  -- gone altogether is left as it is. Results and videos are kept.
  delete from public.peak_attempts pa
  where pa.peak_id = any (seen_peaks) and not (pa.id = any (seen_att))
    and pa.video_id is null and pa.kg is null and pa.lights is null;
  get diagnostics n = row_count; n_deleted := n_deleted + n;

  update public.peak_attempts set removed_at = now()
  where peak_id = any (seen_peaks) and not (id = any (seen_att)) and removed_at is null;
  get diagnostics n = row_count; n_marked := n_marked + n;

  return jsonb_build_object(
    'weeks', cardinality(seen_weeks),
    'days', cardinality(seen_days),
    'exercises', cardinality(seen_ex),
    'new_exercises', n_new_ex,
    'new_blocks', n_new_blocks,
    'peaks', cardinality(seen_peaks),
    'attempts', cardinality(seen_att),
    'deleted', n_deleted,
    'kept_but_removed', n_marked
  );
end;
$$;
