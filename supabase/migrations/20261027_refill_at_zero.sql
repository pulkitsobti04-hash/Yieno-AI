-- 20261027_refill_at_zero.sql
-- TESTING ONLY: no daily schedule. Whenever a charge is bigger than the balance (including a balance of 0), the
-- account is refilled to 100,000 stars on the spot and the charge goes through. Replaces the daily-reset version of
-- deduct_credits from 20261027_test_allowance_100k.sql (run that one first, or this one alone — both are safe).
--
-- TO REVERT before launch: re-apply the daily version (supabase/migrations/20261010_testing_allowance_100.sql's function,
-- with the allowance you want) and then the three lines at the bottom of THIS file.

alter table if exists public.users
  alter column image_credits_daily set default 100000;

-- everyone is brought up to the allowance now (balances above it are left alone)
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
begin
  select image_credits_daily into v_credits
  from public.users
  where id = p_user_id
  for update;

  if v_credits is null then
    return false;                              -- no such account
  end if;

  if v_credits < p_cost then                   -- empty (or too low for this charge): refill instead of refusing
    v_credits := 100000;
    update public.users set image_credits_daily = v_credits where id = p_user_id;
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
