alter table public.quests
  add column if not exists proof_policy jsonb;

alter table public.quests
  drop constraint if exists quests_proof_policy_object_check;

alter table public.quests
  add constraint quests_proof_policy_object_check
  check (proof_policy is null or jsonb_typeof(proof_policy) = 'object');
