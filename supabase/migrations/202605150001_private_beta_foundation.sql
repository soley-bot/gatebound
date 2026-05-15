create type public.stat_key as enum ('STR', 'AGI', 'VIT', 'INT', 'SNS', 'CHA');
create type public.quest_status as enum ('pending', 'complete', 'failed');
create type public.quest_difficulty as enum ('easy', 'normal', 'hard', 'boss');
create type public.proof_decision as enum ('accepted', 'rejected', 'needs_more_evidence', 'not_submitted');
create type public.skill_key as enum ('REROLL', 'SHIELD', 'OVERDRIVE', 'TIME_EXTEND', 'BREAKDOWN');
create type public.system_log_type as enum ('SYS', 'ACK', 'ERR', 'AI', 'RANK', 'USER');

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  focus text not null,
  goals text[] not null default '{}',
  timezone text not null default 'UTC',
  daily_reset_hour integer not null default 4 check (daily_reset_hour between 0 and 23),
  level integer not null default 1 check (level >= 1),
  rank text not null default 'E' check (rank in ('E', 'D', 'C', 'B', 'A', 'S')),
  xp integer not null default 0 check (xp >= 0),
  hp integer not null default 100 check (hp between 0 and 1000),
  mp integer not null default 100 check (mp between 0 and 1000),
  unallocated_stat_points integer not null default 0 check (unallocated_stat_points >= 0),
  unallocated_skill_points integer not null default 0 check (unallocated_skill_points >= 0),
  daily_streak integer not null default 0 check (daily_streak >= 0),
  proof_streak integer not null default 0 check (proof_streak >= 0),
  boss_streak integer not null default 0 check (boss_streak >= 0),
  completed_cycles integer not null default 0 check (completed_cycles >= 0),
  failed_quest_count integer not null default 0 check (failed_quest_count >= 0),
  respec_credits integer not null default 0 check (respec_credits >= 0),
  active_effects jsonb not null default '{"shieldCharges":0,"overdriveCharges":0}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_stats (
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  stat_key public.stat_key not null,
  value integer not null check (value between 0 and 100),
  updated_at timestamptz not null default now(),
  primary key (user_id, stat_key)
);

create table public.skill_catalog (
  skill_key public.skill_key primary key,
  name text not null,
  type text not null check (type in ('active', 'passive')),
  max_level integer not null check (max_level > 0),
  mp_cost integer not null default 0 check (mp_cost >= 0),
  cooldown_hours integer not null default 0 check (cooldown_hours >= 0),
  unlock_requirement text not null,
  description text not null
);

create table public.user_skills (
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  skill_key public.skill_key not null references public.skill_catalog(skill_key),
  level integer not null default 0 check (level >= 0),
  unlocked boolean not null default false,
  cooldown_until timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, skill_key)
);

create table public.level_allocations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  level integer not null check (level >= 2),
  stat_points integer not null check (stat_points >= 0),
  skill_points integer not null check (skill_points >= 0),
  completed boolean not null default false,
  allocation jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create table public.quest_cycles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  cycle_date date not null,
  reset_at timestamptz not null,
  status text not null default 'active' check (status in ('active', 'closed')),
  generated_by text not null default 'ai' check (generated_by in ('ai', 'fallback')),
  created_at timestamptz not null default now(),
  closed_at timestamptz,
  unique (user_id, cycle_date)
);

create table public.quests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  cycle_id uuid not null references public.quest_cycles(id) on delete cascade,
  title text not null,
  description text not null,
  stat_key public.stat_key not null,
  difficulty public.quest_difficulty not null,
  xp_reward integer not null check (
    (difficulty = 'easy' and xp_reward between 40 and 70) or
    (difficulty = 'normal' and xp_reward between 80 and 140) or
    (difficulty = 'hard' and xp_reward between 150 and 240) or
    (difficulty = 'boss' and xp_reward between 300 and 600)
  ),
  stake integer not null default 1 check (stake between 1 and 10),
  status public.quest_status not null default 'pending',
  proof_decision public.proof_decision not null default 'not_submitted',
  verification_requirements text[] not null default '{}',
  ai_reasoning text not null default '',
  due_at timestamptz not null,
  breakdown text[] not null default '{}',
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  failed_at timestamptz
);

create table public.proof_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  quest_id uuid not null references public.quests(id) on delete cascade,
  note text not null default '',
  photo_path text,
  timer_seconds integer check (timer_seconds is null or timer_seconds >= 0),
  ai_decision public.proof_decision not null default 'not_submitted',
  ai_reasoning text not null default '',
  created_at timestamptz not null default now()
);

create table public.system_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  log_type public.system_log_type not null,
  text text not null,
  source text not null default 'backend' check (source in ('backend', 'ai', 'user')),
  created_at timestamptz not null default now()
);

create table public.ai_memories (
  user_id uuid primary key references public.profiles(user_id) on delete cascade,
  best_completion_hour integer check (best_completion_hour between 0 and 23),
  repeated_failures text[] not null default '{}',
  preferred_quest_stats public.stat_key[] not null default '{}',
  proof_quality_trend text not null default 'unknown' check (proof_quality_trend in ('unknown', 'weak', 'steady', 'strong')),
  strongest_stat public.stat_key not null default 'INT',
  weakest_stat public.stat_key not null default 'SNS',
  blockers text[] not null default '{}',
  updated_at timestamptz not null default now()
);

create table public.ai_request_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  function_name text not null,
  model text not null,
  status text not null check (status in ('success', 'error', 'limited')),
  prompt_tokens integer,
  completion_tokens integer,
  error text,
  created_at timestamptz not null default now()
);

create table public.notification_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  kind text not null check (kind in ('morning', 'midday', 'evening', 'final_hour', 'proof_result', 'level_up', 'rank_promotion')),
  scheduled_for timestamptz not null,
  delivered_at timestamptz,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

insert into public.skill_catalog (skill_key, name, type, max_level, mp_cost, cooldown_hours, unlock_requirement, description)
values
  ('REROLL', 'REROLL', 'active', 3, 15, 12, 'Spend 1 skill point.', 'Replace one active quest with a recalibrated objective.'),
  ('SHIELD', 'SHIELD', 'active', 3, 25, 24, 'Spend 1 skill point.', 'Block the next failed-quest penalty.'),
  ('OVERDRIVE', 'OVERDRIVE', 'active', 3, 20, 24, 'Spend 1 skill point.', 'The next accepted quest grants bonus EXP.'),
  ('TIME_EXTEND', 'TIME EXTEND', 'active', 2, 40, 48, 'Reach level 3 and spend 1 skill point.', 'Add two hours to active deadlines.'),
  ('BREAKDOWN', 'BREAKDOWN', 'active', 3, 10, 6, 'Starter System utility.', 'Split one quest into smaller execution steps.')
on conflict (skill_key) do update set
  name = excluded.name,
  type = excluded.type,
  max_level = excluded.max_level,
  mp_cost = excluded.mp_cost,
  cooldown_hours = excluded.cooldown_hours,
  unlock_requirement = excluded.unlock_requirement,
  description = excluded.description;

create index quest_cycles_user_status_idx on public.quest_cycles (user_id, status, cycle_date desc);
create index quests_user_status_due_idx on public.quests (user_id, status, due_at);
create index proof_submissions_quest_idx on public.proof_submissions (quest_id, created_at desc);
create index system_logs_user_created_idx on public.system_logs (user_id, created_at desc);
create index ai_request_logs_user_function_created_idx on public.ai_request_logs (user_id, function_name, created_at desc);
create index notification_events_user_scheduled_idx on public.notification_events (user_id, scheduled_for);

alter table public.profiles enable row level security;
alter table public.user_stats enable row level security;
alter table public.skill_catalog enable row level security;
alter table public.user_skills enable row level security;
alter table public.level_allocations enable row level security;
alter table public.quest_cycles enable row level security;
alter table public.quests enable row level security;
alter table public.proof_submissions enable row level security;
alter table public.system_logs enable row level security;
alter table public.ai_memories enable row level security;
alter table public.ai_request_logs enable row level security;
alter table public.notification_events enable row level security;

create policy "profiles are user owned" on public.profiles for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "user stats are user owned" on public.user_stats for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "skill catalog is readable" on public.skill_catalog for select to authenticated using (true);
create policy "user skills are user owned" on public.user_skills for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "level allocations are user owned" on public.level_allocations for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "quest cycles are user owned" on public.quest_cycles for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "quests are user owned" on public.quests for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "proof submissions are user owned" on public.proof_submissions for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "system logs are user owned" on public.system_logs for select to authenticated using (user_id = auth.uid());
create policy "ai memories are user owned" on public.ai_memories for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "ai request logs are user owned" on public.ai_request_logs for select to authenticated using (user_id = auth.uid());
create policy "notification events are user owned" on public.notification_events for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

grant usage on schema public to authenticated;
grant select, insert, update, delete on
  public.profiles,
  public.user_stats,
  public.user_skills,
  public.level_allocations,
  public.quest_cycles,
  public.quests,
  public.proof_submissions,
  public.ai_memories,
  public.notification_events
to authenticated;
grant select on public.skill_catalog, public.system_logs, public.ai_request_logs to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('quest-proof', 'quest-proof', false, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "quest proof objects are user readable" on storage.objects
for select to authenticated
using (bucket_id = 'quest-proof' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "quest proof objects are user writable" on storage.objects
for insert to authenticated
with check (bucket_id = 'quest-proof' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "quest proof objects are user replaceable" on storage.objects
for update to authenticated
using (bucket_id = 'quest-proof' and (storage.foldername(name))[1] = auth.uid()::text)
with check (bucket_id = 'quest-proof' and (storage.foldername(name))[1] = auth.uid()::text);
