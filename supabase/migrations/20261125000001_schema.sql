-- Abdul Lifts schema. Access rules live in the rls migration.

create type public.app_role as enum ('lifter', 'coach');
create type public.block_kind as enum ('cycle', 'deload', 'peak');
create type public.exercise_role as enum ('top', 'followup', 'accessory');
create type public.lift as enum ('squat', 'bench', 'deadlift');

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- People -------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  -- null until the lifter is set by hand or a coach is invited: no access.
  role public.app_role,
  name text,
  height_cm numeric(5, 1) check (height_cm > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Only one lifter.
create unique index profiles_one_lifter on public.profiles (role) where role = 'lifter';

-- Programme ----------------------------------------------------------------

create table public.blocks (
  id bigint generated always as identity primary key,
  kind public.block_kind not null,
  number int not null check (number > 0),
  name text not null,
  sort_order int not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (kind, number)
);

create table public.weeks (
  id bigint generated always as identity primary key,
  block_id bigint not null references public.blocks (id) on delete restrict,
  -- Spreadsheet tab name, e.g. 'C3W2'. Sync upserts on this.
  sheet_name text not null unique,
  number int not null check (number > 0),
  position int not null,
  is_current boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (block_id, position)
);
create index weeks_block_id on public.weeks (block_id);
create unique index weeks_one_current on public.weeks ((true)) where is_current;

create table public.days (
  id bigint generated always as identity primary key,
  week_id bigint not null references public.weeks (id) on delete restrict,
  number int not null check (number > 0),
  lifter_note text,
  session_rpe numeric(3, 1) check (session_rpe between 1 and 10),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (week_id, number)
);

create table public.exercises (
  id bigint generated always as identity primary key,
  day_id bigint not null references public.days (id) on delete restrict,
  -- Row position within the day block. Sync upserts on (day_id, position).
  position int not null check (position >= 0),
  name text not null,
  weight_kg numeric(6, 1),
  weight_raw numeric,
  rpe numeric(3, 1),
  sets int check (sets > 0),
  -- Text, e.g. 'AMRAP'.
  reps text,
  notes text,
  role public.exercise_role not null,
  -- Weight looked wrong (> 1.5x the training max) and is shown divided by 10.
  flagged boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (day_id, position)
);

create table public.maxes (
  id bigint generated always as identity primary key,
  block_id bigint not null unique references public.blocks (id) on delete restrict,
  squat numeric(5, 1) not null check (squat > 0),
  bench numeric(5, 1) not null check (bench > 0),
  deadlift numeric(5, 1) not null check (deadlift > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Videos and reviews -------------------------------------------------------

create table public.videos (
  id uuid primary key default gen_random_uuid(),
  -- Null for peak attempt videos, which link from peak_attempts instead.
  exercise_id bigint references public.exercises (id) on delete restrict,
  r2_key text not null unique,
  poster_key text,
  duration_s numeric(7, 2) check (duration_s >= 0),
  actual_kg numeric(6, 1),
  actual_reps int check (actual_reps >= 0),
  actual_rpe numeric(3, 1) check (actual_rpe between 1 and 10),
  lifter_note text,
  -- Set by "Send to coach". The coach only sees sent videos.
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index videos_exercise_id on public.videos (exercise_id);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  video_id uuid not null references public.videos (id) on delete cascade,
  coach_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  lights boolean[] check (lights is null or cardinality(lights) = 3),
  technique smallint check (technique between 1 and 10),
  tags text[] not null default '{}',
  remark text,
  next_idea text,
  -- [{ "t": seconds, "text": "..." }]
  markers jsonb not null default '[]' check (jsonb_typeof(markers) = 'array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (video_id, coach_id)
);
create index reviews_coach_id on public.reviews (coach_id);

-- Peaks (meets) ------------------------------------------------------------

create table public.peaks (
  id bigint generated always as identity primary key,
  block_id bigint unique references public.blocks (id) on delete restrict,
  name text not null unique,
  date date,
  bodyweight_kg numeric(4, 1) check (bodyweight_kg > 0),
  -- Best successful lifts.
  squat_kg numeric(5, 1) check (squat_kg > 0),
  bench_kg numeric(5, 1) check (bench_kg > 0),
  deadlift_kg numeric(5, 1) check (deadlift_kg > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.peak_attempts (
  id bigint generated always as identity primary key,
  peak_id bigint not null references public.peaks (id) on delete cascade,
  lift public.lift not null,
  attempt smallint not null check (attempt between 1 and 3),
  kg numeric(5, 1) not null check (kg > 0),
  lights boolean[] check (lights is null or cardinality(lights) = 3),
  red_reason text,
  video_id uuid references public.videos (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (peak_id, lift, attempt)
);

-- updated_at triggers ------------------------------------------------------

do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles', 'blocks', 'weeks', 'days', 'exercises', 'maxes',
    'videos', 'reviews', 'peaks', 'peak_attempts'
  ]
  loop
    execute format(
      'create trigger set_updated_at before update on public.%I
       for each row execute function public.set_updated_at()',
      t
    );
  end loop;
end;
$$;
