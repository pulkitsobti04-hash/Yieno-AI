-- Credit-economics rework: image ≈ $0.02 (generous), video ≈ $0.25-0.50
-- (the real cost driver) — this migration adds the audit trail needed to
-- track actual spend per generation and log every credit movement.
-- ============================================================
-- NOTE: user_id here has NO foreign key. Most identities are anonymous
-- client-generated UUIDs (no auth.users/profiles row) — see migration
-- 002's comment for why generation_jobs.user_id already dropped its FK
-- for the same reason. This table mirrors that reality.

alter table public.generation_jobs
  add column if not exists api_cost_usd numeric(10,4);

create table if not exists public.transactions (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  type text not null check (type in ('debit', 'refund', 'topup', 'monthly_grant')),
  amount integer not null,
  action text,
  job_id text,
  created_at timestamptz default now()
);

create index if not exists idx_transactions_user_created
  on public.transactions(user_id, created_at desc);

-- Written and read exclusively by novamorph-api's service-role client
-- (same as generation_jobs' server-side writes) — no anon-key access
-- path exists for this table, so RLS is intentionally left off rather
-- than adding an auth.uid() policy that anonymous UUIDs could never
-- satisfy anyway.
