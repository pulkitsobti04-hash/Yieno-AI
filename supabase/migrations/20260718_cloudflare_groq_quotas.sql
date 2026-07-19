-- Yieno AI — Cloudflare (image) + Groq (chat) quota separation.
--
-- 20260711_gemini_veo_credits.sql's daily_identity_usage / daily_global_spend
-- tables track exactly one counter per (identity, day). That was fine when
-- only image/video shared it, but chat now needs its own independent daily
-- cap (chat is free/uncredited — it shouldn't compete with or be capped by
-- image generation's budget). Adding a `kind` dimension lets the same
-- reserve_daily_budget/release_daily_budget RPCs serve both without a
-- second parallel set of tables.

-- ── Video launch waitlist ─────────────────────────────────────────
-- Video generation is disabled ("Coming soon") on the homepage's inline
-- quick-generate until there's real budget for Gemini/Veo (its free tier
-- has 0 quota for video). This captures interest at zero cost in the
-- meantime. No identity/auth required — it's a plain email capture.
create table if not exists public.video_waitlist (
  email       text primary key,
  created_at  timestamptz default now()
);
alter table public.video_waitlist enable row level security;

alter table public.daily_identity_usage
  add column if not exists kind text not null default 'generation';

alter table public.daily_identity_usage
  drop constraint if exists daily_identity_usage_pkey;

alter table public.daily_identity_usage
  add primary key (identity, day, kind);

alter table public.daily_global_spend
  add column if not exists kind text not null default 'generation';

alter table public.daily_global_spend
  drop constraint if exists daily_global_spend_pkey;

alter table public.daily_global_spend
  add primary key (day, kind);

create or replace function public.reserve_daily_budget(
  p_identity  text,
  p_est_cost  numeric,
  p_user_cap  integer,
  p_max_spend numeric,
  p_kind      text default 'generation'
) returns text as $$
declare
  v_count integer;
  v_spend numeric;
begin
  insert into public.daily_identity_usage (identity, day, kind, count)
  values (p_identity, current_date, p_kind, 0)
  on conflict (identity, day, kind) do nothing;

  insert into public.daily_global_spend (day, kind, spend)
  values (current_date, p_kind, 0)
  on conflict (day, kind) do nothing;

  select count into v_count
  from public.daily_identity_usage
  where identity = p_identity and day = current_date and kind = p_kind
  for update;

  if v_count >= p_user_cap then
    return 'USER_CAP';
  end if;

  select spend into v_spend
  from public.daily_global_spend
  where day = current_date and kind = p_kind
  for update;

  if v_spend + p_est_cost > p_max_spend then
    return 'BUDGET_CAP';
  end if;

  update public.daily_identity_usage
  set count = count + 1
  where identity = p_identity and day = current_date and kind = p_kind;

  update public.daily_global_spend
  set spend = spend + p_est_cost
  where day = current_date and kind = p_kind;

  return 'OK';
end;
$$ language plpgsql security definer;

create or replace function public.release_daily_budget(
  p_identity text,
  p_est_cost numeric,
  p_kind     text default 'generation'
) returns void as $$
begin
  update public.daily_identity_usage
  set count = greatest(count - 1, 0)
  where identity = p_identity and day = current_date and kind = p_kind;

  update public.daily_global_spend
  set spend = greatest(spend - p_est_cost, 0)
  where day = current_date and kind = p_kind;
end;
$$ language plpgsql security definer;

-- ── Daily credit reset (free plan: 20 credits/day) ───────────────
-- identity_credits was a static one-time wallet (defaulted to 200, never
-- replenished) — it didn't actually reset daily despite that being the
-- advertised free-plan behavior everywhere else in the product. There's no
-- cron infrastructure on the Vercel serverless side, so this resets lazily:
-- deduct/add both check whether the identity's last reset was before today
-- and, if so, reset to the daily allowance first. A user who never comes
-- back gets no server load; one who does gets a correctly-reset balance on
-- their very next request, which is what "resets at midnight UTC" means
-- from their side regardless of how it's implemented under the hood.
alter table public.identity_credits
  add column if not exists last_reset_day date not null default current_date;

alter table public.identity_credits
  alter column credits set default 20;

update public.identity_credits set credits = 20 where credits = 200;

create or replace function public.deduct_identity_credits(
  p_identity text,
  p_amount   integer
) returns boolean as $$
declare
  rows_updated integer;
begin
  insert into public.identity_credits (identity, credits, last_reset_day)
  values (p_identity, 20, current_date)
  on conflict (identity) do nothing;

  update public.identity_credits
  set    credits         = 20,
         last_reset_day  = current_date
  where  identity        = p_identity
  and    last_reset_day  < current_date;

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
  insert into public.identity_credits (identity, credits, last_reset_day)
  values (p_identity, 20, current_date)
  on conflict (identity) do nothing;

  update public.identity_credits
  set    credits         = 20,
         last_reset_day  = current_date
  where  identity        = p_identity
  and    last_reset_day  < current_date;

  update public.identity_credits
  set    credits    = credits + p_amount,
         updated_at = now()
  where  identity    = p_identity;
end;
$$ language plpgsql security definer;
