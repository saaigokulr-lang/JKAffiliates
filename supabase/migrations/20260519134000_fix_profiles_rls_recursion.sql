do $$
declare
  policy_row record;
begin
  if exists (
    select 1
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'profiles'
      and c.relkind = 'r'
  ) then
    execute 'alter table public.profiles enable row level security';

    for policy_row in
      select policyname
      from pg_policies
      where schemaname = 'public'
        and tablename = 'profiles'
    loop
      execute format('drop policy if exists %I on public.profiles', policy_row.policyname);
    end loop;

    execute 'create policy "Authenticated users can view profiles" on public.profiles for select using (auth.role() = ''authenticated'')';
    execute 'create policy "Authenticated users can insert profiles" on public.profiles for insert with check (auth.role() = ''authenticated'')';
    execute 'create policy "Authenticated users can update profiles" on public.profiles for update using (auth.role() = ''authenticated'') with check (auth.role() = ''authenticated'')';
    execute 'create policy "Authenticated users can delete profiles" on public.profiles for delete using (auth.role() = ''authenticated'')';
  end if;
end $$;