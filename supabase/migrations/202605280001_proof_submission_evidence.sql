alter table public.proof_submissions
  add column if not exists evidence_images jsonb not null default '[]'::jsonb;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'proof_submissions_evidence_images_array_check') then
    alter table public.proof_submissions
      add constraint proof_submissions_evidence_images_array_check
      check (jsonb_typeof(evidence_images) = 'array' and jsonb_array_length(evidence_images) <= 3);
  end if;
end $$;

create table if not exists public.proof_submission_evidence (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  quest_id uuid not null references public.quests(id) on delete cascade,
  proof_submission_id uuid not null references public.proof_submissions(id) on delete cascade,
  evidence_index integer not null default 0 check (evidence_index between 0 and 2),
  evidence_type text not null default 'image' check (evidence_type in ('image')),
  storage_path text not null,
  source text check (source is null or source in ('camera', 'library')),
  picked_at timestamptz,
  width integer check (width is null or width >= 0),
  height integer check (height is null or height >= 0),
  mime_type text,
  file_size integer check (file_size is null or file_size >= 0),
  upload_status text not null default 'uploaded' check (upload_status in ('uploaded', 'uploading', 'local', 'failed')),
  created_at timestamptz not null default now(),
  unique (proof_submission_id, evidence_index)
);

alter table public.proof_submission_evidence enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'proof_submission_evidence'
      and policyname = 'proof evidence is user owned'
  ) then
    create policy "proof evidence is user owned"
    on public.proof_submission_evidence
    for all to authenticated
    using (user_id = auth.uid())
    with check (user_id = auth.uid());
  end if;
end $$;

grant select, insert, update, delete on public.proof_submission_evidence to authenticated;

create index if not exists proof_submission_evidence_submission_idx
  on public.proof_submission_evidence (proof_submission_id, evidence_index);

create index if not exists proof_submission_evidence_quest_idx
  on public.proof_submission_evidence (quest_id, created_at desc);

insert into public.proof_submission_evidence (
  user_id,
  quest_id,
  proof_submission_id,
  evidence_index,
  evidence_type,
  storage_path,
  source,
  picked_at,
  width,
  height,
  mime_type,
  file_size,
  upload_status
)
select
  user_id,
  quest_id,
  id,
  0,
  'image',
  photo_path,
  photo_source,
  photo_picked_at,
  photo_width,
  photo_height,
  photo_mime_type,
  photo_file_size,
  'uploaded'
from public.proof_submissions
where photo_path is not null
on conflict (proof_submission_id, evidence_index) do nothing;
