-- 20261027_test_allowance_100k.sql
-- TESTING ONLY: the free daily allowance goes from 100 to 100,000 stars.
-- The API side is FREE_DAILY_STARS in api/_lib/allowance.js (override with the FREE_DAILY_STARS env var).
-- Run this in the Supabase SQL editor so the database agrees with the API.
--
-- TO REVERT before launch:
--   1. set FREE_DAILY_STARS=100 in Vercel (or change the default in api/_lib/allowance.js) and redeploy
--   2. re-run supabase/migrations/20261010_testing_allowance_100.sql EXCEPT its `update` statement, then re-apply the two
--      lines at the bottom of THIS file (search_path + grants) — create or replace resets the function's settings
--   3. lower the balances you want back down, e.g.  update public.users set image_credits_daily = 100 where plan = 'free';

alter table if exists public.users
  alter column image_credits_daily set default 100000;

-- everyone who is below the new allowance is topped up now (balances above it are left alone)
update public.users
set image_credits_daily = greatest(image_credits_daily, 100000)
where plan = 'free';

create or replace function public.deduct_credits(
  p_user_id uuid,
  p_cost    integer,
  p_action  text default 'image'
) returns boolean as $$
declare
  v_credits integer;
  v_plan text;
  v_allowance integer;
begin
  select plan into v_plan from public.users where id = p_user_id;
  v_allowance := 100000;                      -- free; a pro account is topped up to at least this too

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

-- create or replace drops the function's settings and keeps its grants; set both explicitly
alter function public.deduct_credits(uuid, integer, text) set search_path = public, pg_temp;
revoke all on function public.deduct_credits(uuid, integer, text) from public, anon, authenticated;
grant execute on function public.deduct_credits(uuid, integer, text) to service_role;
