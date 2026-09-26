-- Daily credit reset now happens at 00:00 UTC, as the UI states.
-- Before: each reset set daily_reset_at = now() + 24h, a rolling timer that
-- drifted to whenever the user next opened the app.

alter table public.users
  alter column daily_reset_at set default ((date_trunc('day', now() at time zone 'utc') + interval '1 day') at time zone 'utc');

create or replace function public.deduct_credits(
  p_user_id uuid,
  p_cost    integer,
  p_action  text default 'image'
) returns boolean as $$
declare
  v_credits integer;
  v_plan text;
  v_allowance integer := 10;
begin
  select plan into v_plan from public.users where id = p_user_id;
  if v_plan = 'pro' then
    v_allowance := 50;
  else
    v_allowance := 10;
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
