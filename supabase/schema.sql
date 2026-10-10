-- Yieno AI — zero-budget schema (real accounts, image + chat, video deferred)
--
-- Requires signed-in Supabase Auth users (Google OAuth or email/password) —
-- there is no anonymous identity here. Run this in the Supabase SQL Editor
-- on a fresh project, or reconcile manually against 20260711_gemini_veo_
-- credits.sql / 20260718_cloudflare_groq_quotas.sql if those already ran
-- against this project (those tables are keyed by free-text "identity" for
-- anonymous support and are superseded by this file, but are left in place
-- rather than dropped — drop them yourself once you've confirmed nothing
-- still reads them).

-- ── Users ──────────────────────────────────────────────────────────
-- image_credits_daily and free_videos_left are SEPARATE counters on
-- purpose: a single `credits` integer can't express "resets every day" and
-- "3 for the lifetime of the account" at the same time.
create table if not exists public.users (
  id                     uuid primary key references auth.users(id) on delete cascade,
  email                  text,
  plan                   text not null default 'free',
  image_credits_daily    integer not null default 100,
  daily_reset_at         timestamptz not null default ((date_trunc('day', now() at time zone 'utc') + interval '1 day') at time zone 'utc'),
  free_videos_left       integer not null default 3,
  created_at             timestamptz not null default now()
);

-- ── Generations ────────────────────────────────────────────────────
-- Covers images, video, and audio (Sound section: Create Music, Text to
-- Speech, Sound Effects) — named generically on purpose so a new media kind
-- doesn't need its own parallel table when it ships. See
-- supabase/migrations/20260923_sound_audio_type.sql for how 'audio' was
-- added to an already-deployed project without dropping this table.
create table if not exists public.generations (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.users(id) on delete cascade,
  type          text not null check (type in ('image', 'video', 'audio')),
  prompt        text not null,
  output_url    text,
  status        text not null default 'pending' check (status in ('pending', 'complete', 'failed')),
  credits_spent integer not null default 0,
  provider_job  jsonb,  -- async music jobs only; see migrations/20260924_generations_provider_job.sql
  created_at    timestamptz not null default now()
);

create index if not exists idx_generations_user
  on public.generations(user_id, created_at desc);

-- ── Transactions (ledger) ──────────────────────────────────────────
create table if not exists public.transactions (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.users(id) on delete cascade,
  kind           text not null check (kind in ('debit', 'refund', 'grant')),
  amount         integer not null,
  action         text not null,
  generation_id  uuid references public.generations(id) on delete set null,
  created_at     timestamptz not null default now()
);

create index if not exists idx_transactions_user
  on public.transactions(user_id, created_at desc);

-- ── Video launch waitlist ──────────────────────────────────────────
-- Zero-friction — no account required, unlike everything else here.
-- `tool` (toolsConfig.js view id, e.g. 'video-frame') tracks which gated
-- tool's "Notify me" form a signup came from; defaults to 'video' for the
-- original single video waitlist. Composite PK lets one email join more
-- than one tool's waitlist.
create table if not exists public.video_waitlist (
  email       text not null,
  tool        text not null default 'video',
  created_at  timestamptz default now(),
  primary key (email, tool)
);

-- ── Payments (Razorpay credit-pack purchases) ───────────────────────
-- razorpay_order_id/razorpay_payment_id are UNIQUE — that uniqueness is the
-- idempotency guard: api/verify-payment.js and api/razorpay-webhook.js both
-- check "is this payment_id already 'paid'?" before granting credits, so a
-- retry or a webhook-vs-callback race can never double-credit an account.
create table if not exists public.payments (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references public.users(id) on delete cascade,
  pack_id             text not null,
  credits             integer not null,
  amount_paise        integer not null,
  razorpay_order_id   text unique,
  razorpay_payment_id text unique,
  status              text not null default 'created' check (status in ('created', 'paid', 'failed', 'refunded')),
  created_at          timestamptz not null default now()
);

create index if not exists idx_payments_user
  on public.payments(user_id, created_at desc);

-- ── Atomic credit deduction ────────────────────────────────────────
-- Resets image_credits_daily first if the reset time has passed, then
-- debits — all in one transaction so concurrent requests can't both read
-- a stale balance and both succeed ("double-spend" a credit).
create or replace function public.deduct_credits(
  p_user_id uuid,
  p_cost    integer,
  p_action  text default 'image'
) returns boolean as $$
declare
  v_credits integer;
  v_plan text;
  v_allowance integer := 100;
begin
  select plan into v_plan from public.users where id = p_user_id;
  if v_plan = 'pro' then
    v_allowance := 250;
  else
    v_allowance := 100;
  end if;

  update public.users
  set image_credits_daily = greatest(image_credits_daily, v_allowance),
      daily_reset_at      = (date_trunc('day', now() at time zone 'utc') + interval '1 day') at time zone 'utc'
  where id = p_user_id
  and   (daily_reset_at is null or now() >= daily_reset_at);

  select image_credits_daily into v_credits
  from public.users
  where id = p_user_id
  for update;

  if v_credits is null or v_credits < p_cost then
    return false;
  end if;

  update public.users
  set image_credits_daily = image_credits_daily - p_cost
  where id = p_user_id;

  insert into public.transactions (user_id, kind, amount, action)
  values (p_user_id, 'debit', p_cost, p_action);

  return true;
end;
$$ language plpgsql security definer;

create or replace function public.refund_credits(
  p_user_id       uuid,
  p_amount        integer,
  p_generation_id uuid default null
) returns void as $$
begin
  update public.users
  set image_credits_daily = image_credits_daily + p_amount
  where id = p_user_id;

  insert into public.transactions (user_id, kind, amount, action, generation_id)
  values (p_user_id, 'refund', p_amount, 'refund', p_generation_id);
end;
$$ language plpgsql security definer;

-- Grants PURCHASED credits (as opposed to refund_credits, which reverses a
-- failed generation's debit). Only ever called from api/verify-payment.js
-- and api/razorpay-webhook.js, and only after a verified Razorpay signature
-- — never on the strength of a client-reported "success".
create or replace function public.add_credits(
  p_user_id uuid,
  p_amount  integer
) returns void as $$
begin
  update public.users
  set image_credits_daily = image_credits_daily + p_amount
  where id = p_user_id;

  insert into public.transactions (user_id, kind, amount, action)
  values (p_user_id, 'grant', p_amount, 'credit_pack_purchase');
end;
$$ language plpgsql security definer;

-- ── Daily generation quota (protects the free-tier AI provider allowance) ──
-- Separate from credits: credits gate an individual user's spend rate,
-- this gates the WHOLE APP's usage against the AI provider's daily free
-- allowance so no single burst of traffic exhausts it for everyone.
create table if not exists public.daily_usage (
  identity  text not null,   -- user_id::text for per-user, 'global' for the site-wide counter
  kind      text not null,   -- 'image' | 'chat'
  day       date not null default current_date,
  count     integer not null default 0,
  primary key (identity, day, kind)
);

create or replace function public.reserve_daily_quota(
  p_identity text,
  p_kind     text,
  p_cap      integer
) returns boolean as $$
declare
  v_count integer;
begin
  insert into public.daily_usage (identity, kind, day, count)
  values (p_identity, p_kind, current_date, 0)
  on conflict (identity, day, kind) do nothing;

  select count into v_count
  from public.daily_usage
  where identity = p_identity and day = current_date and kind = p_kind
  for update;

  if v_count >= p_cap then
    return false;
  end if;

  update public.daily_usage
  set count = count + 1
  where identity = p_identity and day = current_date and kind = p_kind;

  return true;
end;
$$ language plpgsql security definer;

create or replace function public.release_daily_quota(
  p_identity text,
  p_kind     text
) returns void as $$
begin
  update public.daily_usage
  set count = greatest(count - 1, 0)
  where identity = p_identity and day = current_date and kind = p_kind;
end;
$$ language plpgsql security definer;

-- ── Auto-create the public.users row on signup ────────────────────
create or replace function public.handle_new_auth_user()
returns trigger as $$
begin
  insert into public.users (id, email)
  values (new.id, new.email)
  on conflict (id) do nothing;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- ── Row Level Security ─────────────────────────────────────────────
-- All writes from the browser go through /api/* (service-role key, bypasses
-- RLS) — these policies are what protects direct client reads/writes if the
-- browser ever queries Supabase directly (e.g. reading its own profile).
alter table public.users          enable row level security;
alter table public.generations    enable row level security;
alter table public.transactions   enable row level security;
alter table public.daily_usage    enable row level security;
alter table public.video_waitlist enable row level security;
alter table public.payments       enable row level security;

drop policy if exists users_select_own on public.users;
create policy users_select_own on public.users
  for select using (id = auth.uid());

-- NOTE: Direct client updates on public.users are intentionally disallowed.
-- All credit modifications, quota resets, and plan upgrades MUST go through
-- serverless endpoints (/api/*) using the service-role key to prevent privilege escalation.
drop policy if exists users_update_own on public.users;

drop policy if exists generations_select_own on public.generations;
create policy generations_select_own on public.generations
  for select using (user_id = auth.uid());

drop policy if exists generations_insert_own on public.generations;
create policy generations_insert_own on public.generations
  for insert with check (user_id = auth.uid());

-- Lets a signed-in user delete their own generation rows from /library.
drop policy if exists generations_delete_own on public.generations;
create policy generations_delete_own on public.generations
  for delete using (user_id = auth.uid());

drop policy if exists transactions_select_own on public.transactions;
create policy transactions_select_own on public.transactions
  for select using (user_id = auth.uid());

drop policy if exists payments_select_own on public.payments;
create policy payments_select_own on public.payments
  for select using (user_id = auth.uid());

-- daily_usage and video_waitlist have no policies at all — every access to
-- them goes through the service-role key server-side; with RLS enabled and
-- zero policies, the browser gets nothing, which is the point.

-- ── Storage bucket for generated images ────────────────────────────
insert into storage.buckets (id, name, public)
values ('generations', 'generations', true)
on conflict (id) do nothing;
