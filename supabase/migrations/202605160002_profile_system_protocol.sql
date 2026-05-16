alter table public.profiles
  add column if not exists system_protocol jsonb not null default '{}'::jsonb;
