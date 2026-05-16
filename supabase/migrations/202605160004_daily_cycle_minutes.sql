alter table public.profiles
  alter column daily_minutes set default 1440;

do $$
declare
  constraint_record record;
begin
  for constraint_record in
    select c.conname
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public'
      and t.relname = 'profiles'
      and c.contype = 'c'
      and pg_get_constraintdef(c.oid) ilike '%daily_minutes%'
  loop
    execute format('alter table public.profiles drop constraint %I', constraint_record.conname);
  end loop;

  alter table public.profiles
    add constraint profiles_daily_minutes_check
    check (daily_minutes between 15 and 1440);
end $$;
