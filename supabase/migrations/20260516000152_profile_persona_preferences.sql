alter table public.profiles
  add column if not exists system_persona text not null default 'TACTICIAN'
    check (system_persona in ('MONARCH', 'TACTICIAN', 'MENTOR', 'RIVAL')),
  add column if not exists baseline text not null default 'intermediate'
    check (baseline in ('beginner', 'intermediate', 'advanced')),
  add column if not exists pressure_level text not null default 'standard'
    check (pressure_level in ('low', 'standard', 'hard')),
  add column if not exists daily_minutes integer not null default 60
    check (daily_minutes between 15 and 240),
  add column if not exists proof_style text not null default 'mixed'
    check (proof_style in ('note', 'photo', 'timer', 'mixed'));
