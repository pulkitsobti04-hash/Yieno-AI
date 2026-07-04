-- NovaMorph API — additive schema for the new backend
-- ============================================================
-- IMPORTANT: this project's Supabase database already has a schema from
-- supabase/schema.sql (public.users with Postgres-based credits, an
-- on_auth_user_created trigger, and public.generated_videos with RLS
-- already enabled). This migration is written to sit ALONGSIDE that,
-- not replace it:
--   * A new public.profiles table + a *separately named* trigger
--     (on_auth_user_created_profiles) — the original on_auth_user_created
--     trigger is left completely untouched, so the old users/credits
--     system keeps working exactly as it does today.
--   * public.generated_videos already exists — only a new job_id column
--     is added to it (no DROP/CREATE), and its existing RLS policies are
--     left as-is.
--   * public.generation_jobs is new.
-- ============================================================

-- Profiles (auto-created on auth signup, for the new Redis-credits system)
create table if not exists public.profiles (
  id uuid references auth.users(id) on delete cascade primary key,
  email text,
  plan text default 'free'
    check (plan in ('free','starter','pro','studio')),
  created_at timestamptz default now()
);

-- Backfill any pre-existing auth.users rows (signups that happened before
-- this migration ran) so they aren't locked out of generation_jobs' FK.
insert into public.profiles (id, email)
select id, email from auth.users
on conflict (id) do nothing;

-- Generation jobs
create table if not exists public.generation_jobs (
  id text primary key,
  user_id uuid references public.profiles(id)
    on delete cascade not null,
  prompt text not null,
  enhanced_prompt text,
  type text not null
    check (type in ('video','image','voice')),
  status text default 'processing'
    check (status in ('processing','complete','failed')),
  video_url text,
  thumbnail_url text,
  aspect_ratio text default '16:9',
  duration integer default 5,
  credits_cost integer not null,
  created_at timestamptz default now()
);

create index if not exists idx_jobs_user_created
  on public.generation_jobs(user_id, created_at desc);

-- generated_videos already exists (see supabase/schema.sql) — only add
-- the new link column; its indexes and RLS already cover what we need.
alter table public.generated_videos
  add column if not exists job_id text references public.generation_jobs(id);

-- Auto-create a profiles row on signup. Named distinctly from the
-- existing on_auth_user_created trigger so both fire independently and
-- neither replaces the other.
create or replace function public.handle_new_user_profile()
returns trigger language plpgsql security definer
set search_path = public as $$
begin
  insert into public.profiles(id, email)
  values (new.id, new.email)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_profiles on auth.users;
create trigger on_auth_user_created_profiles
  after insert on auth.users
  for each row execute procedure public.handle_new_user_profile();

-- Increment likes safely — safe to (re)create with the same signature
-- regardless of whether a prior version already exists.
create or replace function increment_likes(video_id uuid)
returns void language sql security definer as $$
  update public.generated_videos
  set likes = likes + 1
  where id = video_id;
$$;

-- RLS for the new tables (generated_videos RLS is already enabled)
alter table public.profiles
  enable row level security;
alter table public.generation_jobs
  enable row level security;

drop policy if exists "Own profile" on public.profiles;
create policy "Own profile" on public.profiles
  for select using (auth.uid() = id);

drop policy if exists "Own jobs" on public.generation_jobs;
create policy "Own jobs" on public.generation_jobs
  for all using (auth.uid() = user_id);

-- Realtime for live showcase — guard against "already a member of
-- publication" if a prior migration already added this table.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'generated_videos'
  ) then
    alter publication supabase_realtime add table public.generated_videos;
  end if;
end $$;
