-- NovaMorph — Supabase Schema
-- Run this in the Supabase SQL Editor (Dashboard → SQL Editor → New Query)
-- ============================================================

-- ── Users table (mirrors auth.users with app-specific columns) ──
create table if not exists public.users (
  id          uuid references auth.users(id) on delete cascade primary key,
  email       text,
  credits     integer not null default 200,
  plan        text    not null default 'free',   -- 'free' | 'pro' | 'enterprise'
  created_at  timestamptz default now(),
  updated_at  timestamptz default now()
);

-- Auto-create a row in public.users whenever someone signs up
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.users (id, email)
  values (new.id, new.email);
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ── Generated videos table ──────────────────────────────────────
create table if not exists public.generated_videos (
  id            uuid default gen_random_uuid() primary key,
  user_id       uuid references auth.users(id) on delete cascade,
  prompt        text        not null,
  video_url     text        not null,
  thumbnail_url text,
  tool_id       text,           -- 'news-studio' | 'talking-head' | etc.
  aspect_ratio  text default '16:9',
  duration      integer default 5,
  is_public     boolean default true,
  likes         integer default 0,
  views         integer default 0,
  created_at    timestamptz default now()
);

-- Fast public feed query (newest public videos first)
create index if not exists idx_public_videos
  on public.generated_videos(is_public, created_at desc)
  where is_public = true;

-- Fast per-user history lookup
create index if not exists idx_user_videos
  on public.generated_videos(user_id, created_at desc);

-- ── Credit functions (atomic, safe) ─────────────────────────────

-- Deduct credits; silently no-ops if balance would go negative
create or replace function public.deduct_credits(
  user_id uuid,
  amount  integer
) returns boolean as $$
declare
  rows_updated integer;
begin
  update public.users
  set    credits    = credits - amount,
         updated_at = now()
  where  id         = user_id
  and    credits   >= amount;

  get diagnostics rows_updated = row_count;
  return rows_updated > 0;   -- true = deduction succeeded
end;
$$ language plpgsql security definer;

-- Add credits back (used for refunds on generation failure)
create or replace function public.add_credits(
  user_id uuid,
  amount  integer
) returns void as $$
begin
  update public.users
  set    credits    = credits + amount,
         updated_at = now()
  where  id         = user_id;
end;
$$ language plpgsql security definer;

-- ── Row Level Security ───────────────────────────────────────────

alter table public.users enable row level security;

create policy "Users can read own profile"
  on public.users for select
  using (auth.uid() = id);

create policy "Users can update own profile"
  on public.users for update
  using (auth.uid() = id);

alter table public.generated_videos enable row level security;

create policy "Public videos visible to all"
  on public.generated_videos for select
  using (is_public = true);

create policy "Users manage own videos"
  on public.generated_videos for all
  using (auth.uid() = user_id);
