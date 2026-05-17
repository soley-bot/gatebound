create table if not exists public.ai_allowed_users (
  email text primary key check (position('@' in email) > 1),
  role text not null default 'tester' check (role in ('developer', 'admin', 'tester')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.ai_allowed_users enable row level security;

insert into public.ai_allowed_users (email, role)
values
  ('143jester@gmail.com', 'developer'),
  ('jesterheng@gmail.com', 'developer')
on conflict (email) do update set
  role = excluded.role,
  updated_at = now();
