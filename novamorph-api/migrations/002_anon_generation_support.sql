-- Support anonymous generation (client-generated UUID identity, no
-- Supabase session) alongside real authed users.
-- ============================================================
-- generation_jobs.user_id previously required a matching row in
-- public.profiles (which only exists for real Supabase signups). The
-- vanilla frontend's Generate button sends a client-generated anonymous
-- UUID with no profiles row, which would violate that FK. Drop it —
-- novamorph-api writes this table exclusively with the service-role key
-- (RLS is never in the path for these writes), so there's no RLS
-- policy relying on this FK either.

alter table public.generation_jobs
  drop constraint if exists generation_jobs_user_id_fkey;
