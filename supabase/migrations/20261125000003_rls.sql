-- Access rules.
--   Lifter: read and write everything (reviews: read and delete only).
--   Coach:  read the programme, maxes and peaks; read videos once sent;
--           write only their own reviews on sent videos.
--   Public: no table access. Only public_home() below.

do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles', 'blocks', 'weeks', 'days', 'exercises', 'maxes',
    'videos', 'reviews', 'peaks', 'peak_attempts'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end;
$$;

alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on functions from anon;

-- Profiles -----------------------------------------------------------------

create policy "signed-in users with a role read profiles"
on public.profiles for select to authenticated
using ((select public.app_role()) is not null);

-- Users may edit only their own name and height, never their role.
revoke update on public.profiles from authenticated;
grant update (name, height_cm) on public.profiles to authenticated;
revoke insert, delete on public.profiles from authenticated;

create policy "users update their own profile"
on public.profiles for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

-- Programme, maxes, peaks: both roles read, lifter writes -------------------

do $$
declare
  t text;
begin
  foreach t in array array[
    'blocks', 'weeks', 'days', 'exercises', 'maxes', 'peaks', 'peak_attempts'
  ]
  loop
    execute format(
      'create policy "lifter and coach read" on public.%I
       for select to authenticated
       using ((select public.app_role()) in (''lifter'', ''coach''))',
      t
    );
    execute format(
      'create policy "lifter writes" on public.%I
       for all to authenticated
       using ((select public.app_role()) = ''lifter'')
       with check ((select public.app_role()) = ''lifter'')',
      t
    );
  end loop;
end;
$$;

-- Videos -------------------------------------------------------------------

create policy "lifter reads all videos, coach reads sent videos"
on public.videos for select to authenticated
using (
  (select public.app_role()) = 'lifter'
  or ((select public.app_role()) = 'coach' and sent_at is not null)
);

create policy "lifter writes videos"
on public.videos for all to authenticated
using ((select public.app_role()) = 'lifter')
with check ((select public.app_role()) = 'lifter');

-- Reviews ------------------------------------------------------------------

create function public.video_is_sent(v uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.videos where id = v and sent_at is not null);
$$;
revoke all on function public.video_is_sent(uuid) from public, anon;
grant execute on function public.video_is_sent(uuid) to authenticated;

create policy "lifter reads reviews, coach reads reviews of sent videos"
on public.reviews for select to authenticated
using (
  (select public.app_role()) = 'lifter'
  or ((select public.app_role()) = 'coach' and public.video_is_sent(video_id))
);

create policy "coach adds own reviews on sent videos"
on public.reviews for insert to authenticated
with check (
  (select public.app_role()) = 'coach'
  and coach_id = (select auth.uid())
  and public.video_is_sent(video_id)
);

create policy "coach edits own reviews"
on public.reviews for update to authenticated
using ((select public.app_role()) = 'coach' and coach_id = (select auth.uid()))
with check (
  (select public.app_role()) = 'coach'
  and coach_id = (select auth.uid())
  and public.video_is_sent(video_id)
);

create policy "coach deletes own reviews, lifter deletes any"
on public.reviews for delete to authenticated
using (
  (select public.app_role()) = 'lifter'
  or ((select public.app_role()) = 'coach' and coach_id = (select auth.uid()))
);

-- Public home --------------------------------------------------------------
-- The only thing anonymous visitors can read. Returns latest peak bests,
-- bodyweight, height, and this week's days with progress counts.
-- No videos, notes, reviews or programme weights.

create function public.public_home()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with current_week as (
    select w.id, w.number, w.block_id, b.sort_order, b.name as block_name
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
        'weeks_in_block', (select count(*) from public.weeks w where w.block_id = cw.block_id),
        'position_in_block', (
          select count(*) from public.weeks w
          where w.block_id = cw.block_id
            and w.position <= (select position from public.weeks where id = cw.id)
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
                where e.day_id = d.id and e.role = 'top'
              ),
              'total', (
                select count(*) from public.exercises e
                where e.day_id = d.id and e.role in ('top', 'followup')
              ),
              'filmed', (
                select count(distinct e.id) from public.exercises e
                join public.videos v on v.exercise_id = e.id
                where e.day_id = d.id and e.role in ('top', 'followup')
              ),
              'reviewed', (
                select count(distinct e.id) from public.exercises e
                join public.videos v on v.exercise_id = e.id
                join public.reviews r on r.video_id = v.id
                where e.day_id = d.id and e.role in ('top', 'followup')
              )
            )
            order by d.number
          )
          from public.days d
          where d.week_id = cw.id
        ), '[]'::jsonb)
      )
      from current_week cw
    )
  );
$$;

revoke all on function public.public_home() from public;
grant execute on function public.public_home() to anon, authenticated;
