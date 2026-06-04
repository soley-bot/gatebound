alter table public.profiles
  add column if not exists equipped_title_key text;

create table if not exists public.user_titles (
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  title_key text not null,
  name text not null,
  icon text,
  unlocked boolean not null default false,
  description text not null default '',
  effect text not null default '',
  effect_type text not null default 'identity' check (effect_type in ('mechanical', 'identity', 'flavor')),
  origin text not null default 'core' check (origin in ('core', 'system', 'ai')),
  equipped boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, title_key)
);

create index if not exists user_titles_user_unlocked_idx
  on public.user_titles (user_id, unlocked, updated_at desc);

alter table public.user_titles enable row level security;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'user_titles'
      and policyname = 'user titles are user owned'
  ) then
    create policy "user titles are user owned" on public.user_titles
      for all to authenticated
      using (user_id = (select auth.uid()))
      with check (user_id = (select auth.uid()));
  end if;
end $$;

grant select, insert, update, delete on public.user_titles to authenticated;

update public.profiles
set equipped_title_key = nullif(system_state->>'equippedTitleKey', '')
where equipped_title_key is null
  and system_state is not null
  and system_state ? 'equippedTitleKey';

insert into public.user_titles (
  user_id,
  title_key,
  name,
  icon,
  unlocked,
  description,
  effect,
  effect_type,
  origin,
  equipped,
  updated_at
)
select
  profiles.user_id,
  title.value->>'key',
  coalesce(nullif(title.value->>'name', ''), title.value->>'key'),
  nullif(title.value->>'icon', ''),
  coalesce((title.value->>'unlocked')::boolean, false),
  coalesce(title.value->>'desc', ''),
  coalesce(title.value->>'effect', ''),
  case
    when title.value->>'effectType' in ('mechanical', 'identity', 'flavor') then title.value->>'effectType'
    else 'identity'
  end,
  case
    when title.value->>'origin' in ('core', 'system', 'ai') then title.value->>'origin'
    else 'core'
  end,
  title.value->>'key' = profiles.system_state->>'equippedTitleKey',
  coalesce(profiles.system_state_uploaded_at, profiles.updated_at, now())
from public.profiles
cross join lateral jsonb_array_elements(coalesce(profiles.system_state->'titles', '[]'::jsonb)) as title(value)
where profiles.system_state is not null
  and title.value ? 'key'
  and nullif(title.value->>'key', '') is not null
on conflict (user_id, title_key) do update set
  name = excluded.name,
  icon = excluded.icon,
  unlocked = excluded.unlocked,
  description = excluded.description,
  effect = excluded.effect,
  effect_type = excluded.effect_type,
  origin = excluded.origin,
  equipped = excluded.equipped,
  updated_at = excluded.updated_at;
