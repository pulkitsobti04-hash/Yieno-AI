-- NovaMorph — Gemini/Veo backend: identity-keyed credits, daily cost-safety
-- caps, and generation records. Run in Supabase SQL Editor.
--
-- public.users (schema.sql) is FK'd to auth.users and can't hold anonymous
-- ids — the vanilla frontend has no real auth wired up yet, so credits and
-- generation records here are keyed by a free-text "identity" (either a
-- real Supabase auth uid or a client-generated anonymous uuid), matching
-- the pattern already used for novamorph-api's generation_jobs table.

-- ── Per-identity credit wallet ───────────────────────────────────
create table if not exists public.identity_credits (
  identity    text primary key,
  credits     integer not null default 200,
  updated_at  timestamptz default now()
);

create or replace function public.deduct_identity_credits(
  p_identity text,
  p_amount   integer
) returns boolean as $$
declare
  rows_updated integer;
begin
  insert into public.identity_credits (identity, credits)
  values (p_identity, 200)
  on conflict (identity) do nothing;

  update public.identity_credits
  set    credits    = credits - p_amount,
         updated_at = now()
  where  identity    = p_identity
  and    credits    >= p_amount;

  get diagnostics rows_updated = row_count;
  return rows_updated > 0;
end;
$$ language plpgsql security definer;

create or replace function public.add_identity_credits(
  p_identity text,
  p_amount   integer
) returns void as $$
begin
  insert into public.identity_credits (identity, credits)
  values (p_identity, 200)
  on conflict (identity) do nothing;

  update public.identity_credits
  set    credits    = credits + p_amount,
         updated_at = now()
  where  identity    = p_identity;
end;
$$ language plpgsql security definer;

-- ── Daily per-identity cap + global $ spend kill-switch ──────────
-- Mirrors novamorph-api's Redis-based reserveDailyBudget/releaseDailyBudget,
-- implemented here as a single atomic Postgres function instead of Lua.
create table if not exists public.daily_identity_usage (
  identity  text not null,
  day       date not null default current_date,
  count     integer not null default 0,
  primary key (identity, day)
);

create table if not exists public.daily_global_spend (
  day    date primary key default current_date,
  spend  numeric not null default 0
);

create or replace function public.reserve_daily_budget(
  p_identity  text,
  p_est_cost  numeric,
  p_user_cap  integer,
  p_max_spend numeric
) returns text as $$
declare
  v_count integer;
  v_spend numeric;
begin
  insert into public.daily_identity_usage (identity, day, count)
  values (p_identity, current_date, 0)
  on conflict (identity, day) do nothing;

  insert into public.daily_global_spend (day, spend)
  values (current_date, 0)
  on conflict (day) do nothing;

  select count into v_count
  from public.daily_identity_usage
  where identity = p_identity and day = current_date
  for update;

  if v_count >= p_user_cap then
    return 'USER_CAP';
  end if;

  select spend into v_spend
  from public.daily_global_spend
  where day = current_date
  for update;

  if v_spend + p_est_cost > p_max_spend then
    return 'BUDGET_CAP';
  end if;

  update public.daily_identity_usage
  set count = count + 1
  where identity = p_identity and day = current_date;

  update public.daily_global_spend
  set spend = spend + p_est_cost
  where day = current_date;

  return 'OK';
end;
$$ language plpgsql security definer;

create or replace function public.release_daily_budget(
  p_identity text,
  p_est_cost numeric
) returns void as $$
begin
  update public.daily_identity_usage
  set count = greatest(count - 1, 0)
  where identity = p_identity and day = current_date;

  update public.daily_global_spend
  set spend = greatest(spend - p_est_cost, 0)
  where day = current_date;
end;
$$ language plpgsql security definer;

-- ── Generation records (Gemini image / Veo video) ────────────────
create table if not exists public.generations (
  id          uuid default gen_random_uuid() primary key,
  identity    text not null,
  type        text not null check (type in ('image', 'video')),
  status      text not null default 'processing' check (status in ('processing', 'complete', 'failed')),
  prompt      text not null,
  url         text,
  cost_usd    numeric,
  credits_cost integer,
  operation_id text,
  created_at  timestamptz default now()
);

create index if not exists idx_generations_identity
  on public.generations(identity, created_at desc);

create index if not exists idx_generations_operation
  on public.generations(operation_id) where operation_id is not null;

-- RLS: server-side only (service role key bypasses RLS) — no public policies
-- needed since these tables are never queried directly from the browser.
alter table public.identity_credits    enable row level security;
alter table public.daily_identity_usage enable row level security;
alter table public.daily_global_spend   enable row level security;
alter table public.generations          enable row level security;

-- ── Storage bucket for generated images/videos ───────────────────
insert into storage.buckets (id, name, public)
values ('generations', 'generations', true)
on conflict (id) do nothing;
