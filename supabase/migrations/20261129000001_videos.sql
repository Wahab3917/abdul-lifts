-- Videos: a row is created when an upload starts and marked uploaded once the
-- file is in R2. The coach only sees videos that are both sent and uploaded, so
-- "Send to coach" can be pressed mid-upload.

alter table public.videos add column uploaded_at timestamptz;

-- Coach reads sent, finished videos ---------------------------------------------

drop policy "lifter reads all videos, coach reads sent videos" on public.videos;
create policy "lifter reads all videos, coach reads sent uploaded videos"
on public.videos for select to authenticated
using (
  (select public.app_role()) = 'lifter'
  or (
    (select public.app_role()) = 'coach'
    and sent_at is not null
    and uploaded_at is not null
  )
);

-- Reviews follow the same rule.
create or replace function public.video_is_sent(v uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.videos
    where id = v and sent_at is not null and uploaded_at is not null
  );
$$;

-- Public home counts only finished uploads as filmed ---------------------------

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
                join public.videos v on v.exercise_id = e.id and v.uploaded_at is not null
                where e.day_id = d.id and e.role in ('top', 'followup') and e.removed_at is null
              ),
              'reviewed', (
                select count(distinct e.id) from public.exercises e
                join public.videos v on v.exercise_id = e.id and v.uploaded_at is not null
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
