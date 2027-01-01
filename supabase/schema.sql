-- NIK RACE — Supabase schema for accounts, global records & leaderboards
-- Run this once in your Supabase project: SQL Editor -> New query -> paste -> Run.
-- See docs/supabase-setup.md for the full walkthrough.

-- ---------------------------------------------------------------------------
-- Profiles (one row per signed-in player, created automatically at sign-up)
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  driver_name text not null check (char_length(driver_name) between 1 and 24),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Typing race results (every submitted finish; leaderboards pick the best)
-- ---------------------------------------------------------------------------
create table if not exists public.scores (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  driver_name text not null check (char_length(driver_name) between 1 and 24),
  mode text not null check (mode in ('gp', 'blitz')),
  difficulty text not null check (difficulty in ('street', 'gt', 'apex')),
  score integer not null check (score between 0 and 1000000),
  wpm numeric(6, 1) not null check (wpm between 0 and 400),
  accuracy numeric(5, 1) not null check (accuracy between 0 and 100),
  time_seconds numeric(8, 2) check (time_seconds is null or time_seconds between 0 and 86400),
  distance_meters numeric(8, 1) check (distance_meters is null or distance_meters between 0 and 100000),
  placement integer check (placement is null or placement between 1 and 16),
  car_id text check (car_id is null or char_length(car_id) <= 32),
  created_at timestamptz not null default now()
);

create index if not exists scores_board_idx on public.scores (mode, difficulty, score desc);
create index if not exists scores_user_idx on public.scores (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Drive GP results (finish times per track; lowest time leads each board)
-- ---------------------------------------------------------------------------
create table if not exists public.drive_scores (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  driver_name text not null check (char_length(driver_name) between 1 and 24),
  track_id text not null check (char_length(track_id) between 1 and 32),
  total_time_sec numeric(8, 2) not null check (total_time_sec between 1 and 86400),
  placement integer check (placement is null or placement between 1 and 16),
  car_id text check (car_id is null or char_length(car_id) <= 32),
  created_at timestamptz not null default now()
);

create index if not exists drive_scores_board_idx on public.drive_scores (track_id, total_time_sec asc);
create index if not exists drive_scores_user_idx on public.drive_scores (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Auto-create a profile when a new auth user signs up
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, driver_name)
  values (
    new.id,
    left(coalesce(nullif(btrim(new.raw_user_meta_data ->> 'driver_name'), ''), 'RACER'), 24)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- Reads are public (leaderboards). Writes are insert-only and only for the
-- signed-in owner of the row, so players cannot forge or edit rivals' records
-- through the API. (The anon key is public by design; RLS is the security.)
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.scores enable row level security;
alter table public.drive_scores enable row level security;

drop policy if exists "Profiles are viewable by everyone" on public.profiles;
create policy "Profiles are viewable by everyone"
  on public.profiles for select using (true);

drop policy if exists "Users can create their own profile" on public.profiles;
create policy "Users can create their own profile"
  on public.profiles for insert with check (auth.uid() = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "Scores are viewable by everyone" on public.scores;
create policy "Scores are viewable by everyone"
  on public.scores for select using (true);

drop policy if exists "Signed-in users submit their own scores" on public.scores;
create policy "Signed-in users submit their own scores"
  on public.scores for insert with check (auth.uid() = user_id);

drop policy if exists "Drive scores are viewable by everyone" on public.drive_scores;
create policy "Drive scores are viewable by everyone"
  on public.drive_scores for select using (true);

drop policy if exists "Signed-in users submit their own drive scores" on public.drive_scores;
create policy "Signed-in users submit their own drive scores"
  on public.drive_scores for insert with check (auth.uid() = user_id);

-- Table privileges for the REST API (RLS policies above still apply).
grant select on public.profiles, public.scores, public.drive_scores to anon, authenticated;
grant insert, update on public.profiles to authenticated;
grant insert on public.scores, public.drive_scores to authenticated;

-- ---------------------------------------------------------------------------
-- Leaderboard views: each player's best result per board
-- ---------------------------------------------------------------------------
create or replace view public.leaderboard_best
with (security_invoker = true) as
select distinct on (s.user_id, s.mode, s.difficulty)
  s.user_id,
  s.driver_name,
  s.mode,
  s.difficulty,
  s.score,
  s.wpm,
  s.accuracy,
  s.car_id,
  s.created_at
from public.scores s
order by s.user_id, s.mode, s.difficulty, s.score desc, s.created_at asc;

create or replace view public.drive_leaderboard_best
with (security_invoker = true) as
select distinct on (d.user_id, d.track_id)
  d.user_id,
  d.driver_name,
  d.track_id,
  d.total_time_sec,
  d.placement,
  d.car_id,
  d.created_at
from public.drive_scores d
order by d.user_id, d.track_id, d.total_time_sec asc, d.created_at asc;

grant select on public.leaderboard_best, public.drive_leaderboard_best to anon, authenticated;
