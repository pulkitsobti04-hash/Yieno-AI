-- Lock down what the browser's keys (anon / authenticated) can do in Postgres.
--
-- CRITICAL: the credit functions (add_credits, refund_credits, deduct_credits,
-- reserve_daily_quota, ...) are SECURITY DEFINER. Postgres grants EXECUTE on new
-- functions to PUBLIC by default, and Supabase exposes every public-schema function
-- at /rest/v1/rpc/<name> to the anon and authenticated roles. Without the revokes
-- below, any signed-in user — or anyone holding the public anon key — could call
--   POST /rest/v1/rpc/add_credits {"p_user_id": "<their id>", "p_amount": 1000000}
-- and mint credits. Every call to these functions in this app is made server-side
-- with the service-role key (api/_lib/*.js), which is unaffected.
--
-- Safe to re-run.

-- 1. Functions: nobody but the service role may execute anything in public.
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.prokind = 'f'
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $$;

-- Functions created in future migrations start locked down too.
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges in schema public grant execute on functions to service_role;

-- 2. SECURITY DEFINER functions must not resolve names through a caller-controlled search_path.
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prokind = 'f' and p.prosecdef
  loop
    execute format('alter function %s set search_path = public, pg_temp', f.sig);
  end loop;
end $$;

-- 3. Tables: the browser may only READ its own rows (RLS policies decide which) and
--    delete its own generations. Every other write goes through /api/* with the service key.
revoke insert, update, delete, truncate, references, trigger on public.users          from anon, authenticated;
revoke insert, update, delete, truncate, references, trigger on public.transactions   from anon, authenticated;
revoke insert, update, delete, truncate, references, trigger on public.payments       from anon, authenticated;
revoke all on public.daily_usage    from anon, authenticated;
revoke all on public.video_waitlist from anon, authenticated;
revoke all on public.users, public.transactions, public.payments from anon;
revoke insert, update, truncate, references, trigger on public.generations from authenticated;

-- Legacy identity-keyed tables from the 20260711 / 20260718 migrations (if present).
do $$
declare t text;
begin
  foreach t in array array['identity_credits', 'daily_identity_usage', 'daily_global_spend'] loop
    if to_regclass('public.' || t) is not null then
      execute format('alter table public.%I enable row level security', t);
      execute format('revoke all on public.%I from anon, authenticated', t);
    end if;
  end loop;
end $$;

-- 4. Storage: the `generations` bucket is public for READING by URL only. Browsers upload
--    exclusively through server-issued signed upload URLs, so no role needs a write policy.
do $$
declare p record;
begin
  for p in
    select policyname from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')
      and roles && array['anon', 'authenticated', 'public']::name[]
      and (coalesce(qual, '') ilike '%generations%' or coalesce(with_check, '') ilike '%generations%')
  loop
    execute format('drop policy %I on storage.objects', p.policyname);
  end loop;
end $$;

-- Verify (expect zero rows from both):
-- select p.proname, r.rolname from pg_proc p
--   join pg_namespace n on n.oid = p.pronamespace and n.nspname = 'public'
--   cross join (select rolname from pg_roles where rolname in ('anon','authenticated')) r
--   where has_function_privilege(r.rolname, p.oid, 'execute');
-- select grantee, table_name, privilege_type from information_schema.role_table_grants
--   where table_schema = 'public' and grantee in ('anon','authenticated')
--     and privilege_type in ('INSERT','UPDATE','DELETE') and table_name <> 'generations';
