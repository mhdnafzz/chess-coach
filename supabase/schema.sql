-- ============================================================================
-- Grandmaster Coach: Supabase Storage & Postgres Schema
-- Run this in the Supabase SQL Editor in one click.
-- ============================================================================

-- 1. Public Storage Bucket for Voice Models (under 50 MB per file limit)
insert into storage.buckets (id, name, public)
values ('voice-models', 'voice-models', true)
on conflict (id) do update set public = true;

drop policy if exists "Public read access for voice-models" on storage.objects;
create policy "Public read access for voice-models"
  on storage.objects for select
  using (bucket_id = 'voice-models');

-- 2. User Profiles & Ratings
create table if not exists public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  username text not null default 'Player',
  selected_coach_id text not null default 'coach-david',
  ratings_json jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = user_id);

drop policy if exists "Users can upsert own profile" on public.profiles;
create policy "Users can upsert own profile"
  on public.profiles for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = user_id);

-- 3. Completed & Reviewed Games
create table if not exists public.games (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  pgn text not null,
  white_name text not null,
  black_name text not null,
  result text not null default '*',
  white_accuracy real not null default 0,
  black_accuracy real not null default 0,
  move_count integer not null default 0,
  opening_name text,
  played_at timestamptz not null default now()
);

create index if not exists idx_games_user_played_at on public.games (user_id, played_at desc);

alter table public.games enable row level security;

drop policy if exists "Users can view own games" on public.games;
create policy "Users can view own games"
  on public.games for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own games" on public.games;
create policy "Users can insert own games"
  on public.games for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own games" on public.games;
create policy "Users can update own games"
  on public.games for update
  using (auth.uid() = user_id);

drop policy if exists "Users can delete own games" on public.games;
create policy "Users can delete own games"
  on public.games for delete
  using (auth.uid() = user_id);

-- 4. Saved Collections, Variations & Mistake Drills
create table if not exists public.collections_and_drills (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  collection_name text not null default 'My Mistakes',
  item_type text not null check (item_type in ('mistake', 'variation', 'opening')),
  fen text not null,
  target_move text not null,
  coach_note text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_drills_user_created on public.collections_and_drills (user_id, created_at desc);

alter table public.collections_and_drills enable row level security;

drop policy if exists "Users can view own drills" on public.collections_and_drills;
create policy "Users can view own drills"
  on public.collections_and_drills for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own drills" on public.collections_and_drills;
create policy "Users can insert own drills"
  on public.collections_and_drills for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own drills" on public.collections_and_drills;
create policy "Users can update own drills"
  on public.collections_and_drills for update
  using (auth.uid() = user_id);

drop policy if exists "Users can delete own drills" on public.collections_and_drills;
create policy "Users can delete own drills"
  on public.collections_and_drills for delete
  using (auth.uid() = user_id);
