alter table public.proof_submissions
  add column if not exists quality text,
  add column if not exists suggested_next_proof text not null default '',
  add column if not exists review_source text not null default 'ai',
  add column if not exists review_model text,
  add column if not exists attempt_number integer not null default 1,
  add column if not exists photo_source text,
  add column if not exists photo_picked_at timestamptz,
  add column if not exists photo_width integer,
  add column if not exists photo_height integer,
  add column if not exists photo_mime_type text,
  add column if not exists photo_file_size integer,
  add column if not exists client_proof_rules jsonb not null default '{}'::jsonb;

alter table public.quests
  add column if not exists proof_quality text,
  add column if not exists proof_source text,
  add column if not exists accepted_proof_submission_id uuid references public.proof_submissions(id) on delete set null,
  add column if not exists proof_attempt_count integer;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'proof_submissions_quality_check') then
    alter table public.proof_submissions
      add constraint proof_submissions_quality_check
      check (quality is null or quality in ('accepted_strong', 'accepted_weak', 'needs_more_detail', 'rejected'));
  end if;

  if not exists (select 1 from pg_constraint where conname = 'proof_submissions_review_source_check') then
    alter table public.proof_submissions
      add constraint proof_submissions_review_source_check
      check (review_source in ('ai', 'local', 'local_rule', 'legacy'));
  end if;

  if not exists (select 1 from pg_constraint where conname = 'proof_submissions_attempt_number_check') then
    alter table public.proof_submissions
      add constraint proof_submissions_attempt_number_check
      check (attempt_number >= 1);
  end if;

  if not exists (select 1 from pg_constraint where conname = 'proof_submissions_photo_source_check') then
    alter table public.proof_submissions
      add constraint proof_submissions_photo_source_check
      check (photo_source is null or photo_source in ('camera', 'library'));
  end if;

  if not exists (select 1 from pg_constraint where conname = 'quests_proof_quality_check') then
    alter table public.quests
      add constraint quests_proof_quality_check
      check (proof_quality is null or proof_quality in ('accepted_strong', 'accepted_weak', 'needs_more_detail', 'rejected'));
  end if;

  if not exists (select 1 from pg_constraint where conname = 'quests_proof_source_check') then
    alter table public.quests
      add constraint quests_proof_source_check
      check (proof_source is null or proof_source in ('ai', 'local', 'local_rule', 'legacy'));
  end if;
end $$;

create index if not exists proof_submissions_attempt_idx on public.proof_submissions (quest_id, attempt_number);
create index if not exists quests_accepted_proof_submission_idx on public.quests (accepted_proof_submission_id);

with ranked as (
  select
    id,
    row_number() over (partition by quest_id order by created_at, id) as attempt_number
  from public.proof_submissions
)
update public.proof_submissions ps
set
  attempt_number = ranked.attempt_number,
  quality = coalesce(
    ps.quality,
    case
      when ps.ai_decision = 'accepted' then 'accepted_weak'
      when ps.ai_decision = 'needs_more_evidence' then 'needs_more_detail'
      when ps.ai_decision = 'rejected' then 'rejected'
      else null
    end
  ),
  review_source = coalesce(nullif(ps.review_source, ''), 'ai')
from ranked
where ranked.id = ps.id;

with latest_accepted as (
  select distinct on (quest_id)
    quest_id,
    id,
    quality,
    attempt_number
  from public.proof_submissions
  where ai_decision = 'accepted'
  order by quest_id, created_at desc, id desc
)
update public.quests q
set
  accepted_proof_submission_id = latest_accepted.id,
  proof_quality = coalesce(latest_accepted.quality, 'accepted_weak'),
  proof_source = 'ai',
  proof_attempt_count = latest_accepted.attempt_number
from latest_accepted
where
  latest_accepted.quest_id = q.id
  and q.status = 'complete'
  and q.proof_decision = 'accepted';

update public.quests
set
  proof_quality = coalesce(proof_quality, 'accepted_weak'),
  proof_source = coalesce(proof_source, 'legacy'),
  proof_attempt_count = coalesce(proof_attempt_count, 1)
where
  status = 'complete'
  and proof_decision = 'accepted'
  and accepted_proof_submission_id is null;

with current_state_quests as (
  select
    p.user_id,
    (quest->>'id')::uuid as quest_id
  from public.profiles p
  cross join lateral jsonb_array_elements(coalesce((p.system_state::jsonb)->'quests', '[]'::jsonb)) as quest
  where
    p.system_state is not null
    and (quest->>'id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
)
update public.quest_cycles qc
set
  status = 'closed',
  closed_at = coalesce(qc.closed_at, p.system_state_uploaded_at, now())
from public.profiles p
where
  p.user_id = qc.user_id
  and p.system_state_uploaded_at is not null
  and qc.status = 'active'
  and qc.reset_at < p.system_state_uploaded_at
  and not exists (
    select 1
    from public.quests q
    join current_state_quests csq on csq.quest_id = q.id and csq.user_id = q.user_id
    where q.cycle_id = qc.id
  );
