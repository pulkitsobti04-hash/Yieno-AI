-- 20261107_agent_api.sql — tables behind the private Agent API (api/_lib/agentApi.js).
-- Service-role only: RLS is on with no policies, and the browser roles get nothing.
-- Safe to re-run.

-- One row per Idempotency-Key. The same key (with the same request) never generates or charges twice: the first
-- answer is stored here and returned again on every repeat.
create table if not exists public.agent_idempotency (
  idempotency_key text        primary key,
  user_id         uuid        not null,
  endpoint        text        not null,
  request_hash    text        not null,
  status          text        not null default 'processing' check (status in ('processing', 'done')),
  http_status     integer,
  response        jsonb,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index if not exists idx_agent_idempotency_created on public.agent_idempotency (created_at);

-- One row per call: when, which endpoint, model, variant, stars, outcome, key, error.
create table if not exists public.agent_calls (
  id              bigint      generated always as identity primary key,
  created_at      timestamptz not null default now(),
  endpoint        text        not null,
  model           text,
  variant         jsonb,
  stars           numeric     not null default 0,
  status          text        not null,   -- ok | pending | error | blocked | rejected | replayed | failed
  idempotency_key text,
  error           text,
  job_id          uuid,
  http_status     integer,
  duration_ms     integer
);
create index if not exists idx_agent_calls_created on public.agent_calls (created_at desc);
create index if not exists idx_agent_calls_job on public.agent_calls (job_id) where job_id is not null;

alter table public.agent_idempotency enable row level security;
alter table public.agent_calls       enable row level security;
revoke all on public.agent_idempotency from anon, authenticated;
revoke all on public.agent_calls       from anon, authenticated;
grant all on public.agent_idempotency to service_role;
grant all on public.agent_calls       to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Verify (expect both rows, rls_enabled = true):
-- select relname, relrowsecurity as rls_enabled from pg_class
--  where relnamespace = 'public'::regnamespace and relname in ('agent_idempotency', 'agent_calls');
