-- ============================================================================
-- RoboQuest 3D Differential-Drive Robot Simulator
-- Supabase PostgreSQL Schema & Row Level Security (RLS) Policies
-- ============================================================================
-- Run this entire script inside the Supabase Dashboard -> SQL Editor.

-- Enable pgcrypto if not already enabled (for gen_random_uuid())
create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Helper trigger to automatically maintain updated_at timestamps
-- ----------------------------------------------------------------------------
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 2. student_progress table
-- Tracks earned stars, best (fewest) block count, and completion per mission
-- ----------------------------------------------------------------------------
create table if not exists public.student_progress (
  user_id uuid not null references auth.users (id) on delete cascade,
  scene_id text not null check (scene_id in ('sandbox_arena', 'mars_canyon', 'toy_factory', 'cyber_park')),
  mission_id text not null,
  stars smallint not null default 0 check (stars >= 0 and stars <= 3),
  best_block_count integer not null default 0 check (best_block_count >= 0),
  completed boolean not null default false,
  updated_at timestamptz not null default now(),
  constraint student_progress_pkey primary key (user_id, scene_id, mission_id)
);

drop trigger if exists set_student_progress_updated_at on public.student_progress;
create trigger set_student_progress_updated_at
  before update on public.student_progress
  for each row
  execute function public.handle_updated_at();

create index if not exists idx_student_progress_user_id
  on public.student_progress (user_id);

-- Row Level Security for student_progress
alter table public.student_progress enable row level security;

drop policy if exists "Students can read own progress" on public.student_progress;
create policy "Students can read own progress"
  on public.student_progress
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Students can insert own progress" on public.student_progress;
create policy "Students can insert own progress"
  on public.student_progress
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Students can update own progress" on public.student_progress;
create policy "Students can update own progress"
  on public.student_progress
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Students can delete own progress" on public.student_progress;
create policy "Students can delete own progress"
  on public.student_progress
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 3. student_programs table
-- Stores serialized Google Blockly workspaces (Autosave + named programs)
-- ----------------------------------------------------------------------------
create table if not exists public.student_programs (
  id uuid not null default gen_random_uuid() primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  scene_id text not null check (scene_id in ('sandbox_arena', 'mars_canyon', 'toy_factory', 'cyber_park')),
  program_name text not null check (char_length(trim(program_name)) > 0),
  workspace_json jsonb not null default '{}'::jsonb,
  is_autosave boolean not null default false,
  updated_at timestamptz not null default now(),
  constraint student_programs_user_scene_name_key unique (user_id, scene_id, program_name)
);

drop trigger if exists set_student_programs_updated_at on public.student_programs;
create trigger set_student_programs_updated_at
  before update on public.student_programs
  for each row
  execute function public.handle_updated_at();

create index if not exists idx_student_programs_user_scene
  on public.student_programs (user_id, scene_id);

-- Row Level Security for student_programs
alter table public.student_programs enable row level security;

drop policy if exists "Students can read own programs" on public.student_programs;
create policy "Students can read own programs"
  on public.student_programs
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Students can insert own programs" on public.student_programs;
create policy "Students can insert own programs"
  on public.student_programs
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Students can update own programs" on public.student_programs;
create policy "Students can update own programs"
  on public.student_programs
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Students can delete own programs" on public.student_programs;
create policy "Students can delete own programs"
  on public.student_programs
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- Ensure authenticated role has table permissions and reload PostgREST schema cache
grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.student_progress to authenticated;
grant select, insert, update, delete on table public.student_programs to authenticated;
notify pgrst, 'reload schema';
