alter table public.profiles
  add column if not exists system_state jsonb,
  add column if not exists system_state_uploaded_at timestamptz;
