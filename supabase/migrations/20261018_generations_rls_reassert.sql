-- Re-assert per-user isolation on public.generations.
-- Symptom this fixes: one account's creations visible in another account's
-- Library. The repo schema already scopes rows to auth.uid(), but a project
-- created from the older 20260711 migration (or edited in the dashboard) can
-- carry a permissive policy (e.g. `using (true)`); permissive policies OR
-- together, so one stray policy exposes every row. Drop them all and recreate.
alter table public.generations enable row level security;

do $$
declare p record;
begin
  for p in select policyname from pg_policies
           where schemaname = 'public' and tablename = 'generations' loop
    execute format('drop policy %I on public.generations', p.policyname);
  end loop;
end $$;

create policy generations_select_own on public.generations
  for select to authenticated using (user_id = auth.uid());
create policy generations_insert_own on public.generations
  for insert to authenticated with check (user_id = auth.uid());
create policy generations_delete_own on public.generations
  for delete to authenticated using (user_id = auth.uid());

-- Browser roles get no blanket table access beyond what the policies allow.
revoke all on public.generations from anon;
revoke update on public.generations from authenticated;

-- Verify: should return 3 rows, all with qual/with_check on user_id = auth.uid().
-- select policyname, cmd, roles, qual, with_check from pg_policies
--  where schemaname = 'public' and tablename = 'generations';
