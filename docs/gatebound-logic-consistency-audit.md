# Gatebound Logic Consistency Audit

Last updated: 2026-05-17
Checkpoint base: `e48ba78 fix: align quest cycle timers`

## Purpose

This audit tracks places where one product rule appears in more than one layer:

- local game state in `src/system.ts`
- UI copy and countdown behavior
- Supabase Edge Functions
- database fields
- AI payloads and fallback context
- regression tests

The main rule is still: deterministic code owns mechanics. AI may flavor or suggest, but must not own XP, stats, rank, deadlines, penalties, unlocks, cooldowns, or completion state.

## Fixed In This Pass

### Quest Cycle Timer

- Local quest cycles now use a full 24-hour window by default.
- AI-generated quest content can no longer override the phone's deterministic local deadline.
- Reroll preserves the current cycle deadline.
- Supabase `generate-daily-quests` now computes `due_at` from `daily_minutes` instead of UTC 04:00.
- Status UI now shows the active quest due time instead of a stale fixed reset hour.

### Daily Reset Shielding

- Local `runDailyReset` now applies shield charges to only the first failed quest(s).
- XP loss and stat loss now follow the same shielded/unshielded quest split.
- Regression coverage was added for one shield charge with multiple pending quests.

### Cloud Reset Guard

- Supabase `run-daily-reset` now selects only pending quests whose `due_at` has passed.
- The update is scoped to the selected expired quest ids.
- This keeps direct/manual function calls from failing a future active cycle.

### AI Fallback Context

- Reward flavor fallback context now uses `daily_minutes: 1440`, matching the current daily cycle.

## Current Source Of Truth

The app is currently local-first. The phone-side state in `src/system.ts` is the actual mechanics engine for normal use:

- completing quests
- applying reset penalties
- using skills
- calculating level and rank
- applying title/skill/class rewards
- preserving local state

Cloud backup exists, and AI functions read compact context, but the main app does not currently call remote mutation functions for quest completion, skill use, or daily reset.

## Remaining Inconsistencies To Fix Before Remote Mechanics Sync

### Remote `complete-quest` Is Not Equivalent To Local `completeQuest`

The Edge Function currently handles basic XP, level, MP, proof streak, and overdrive. It does not fully mirror local mechanics:

- no `THE_PERSISTENT` title XP multiplier
- no HP recovery on quest completion
- no daily clear detection for `daily_streak` and `completed_cycles`
- no boss streak update
- no rank recalculation
- no title/skill/system reward drops
- no pending allocation merge behavior

Do not wire `syncCompleteQuest` into the live app until this is aligned or intentionally replaced by local-state backup.

### Remote `use-skill` Is Not Equivalent To Local `useSkill`

The Edge Function uses catalog base MP cost and cooldown. Local mechanics reduce MP cost through INT and cooldown through AGI.

Remote `use-skill` also uses simpler breakdown/reroll behavior than local:

- no stat-based MP cost reduction
- no stat-based cooldown reduction
- no local-style breakdown text using the quest title
- no max-level guard when skills are upgraded elsewhere

Do not wire `syncUseSkill` into the live app until the formulas are shared or duplicated exactly.

### Remote `run-daily-reset` Is Still A Simplified Penalty Engine

The Edge Function is now deadline-safe, but it still does not fully mirror local reset mechanics:

- no stat loss
- no HP/MP loss
- no level recalculation after XP loss
- no boss streak reset behavior
- no detailed `lastPenalty` equivalent because that is local state

If remote reset becomes a real server-side mechanic, port the local penalty rules deliberately and add function-level tests.

### `dailyResetHour` Is Now Mostly Legacy State

`dailyResetHour` still exists in local state and the database schema, but the current product rule is a 24-hour quest window from cycle creation. It is not driving the countdown anymore.

Options:

- keep it as legacy/internal until a future "fixed daily reset time" setting is designed
- remove it in a later schema/state cleanup
- repurpose it only if the product intentionally returns to a fixed reset hour

Do not mix it back into active deadline calculation without changing tests and copy together.

## Recommended Next Pass

1. Decide whether cloud should be a backup layer or a second mechanics engine.
2. If backup-only: remove or clearly mark unused remote mutation wrappers.
3. If server mechanics: extract shared formulas or port local mechanics into Edge Functions with tests.
4. Add a small "mechanics contract" test set for XP, reset, skill cost, cooldown, rank, and deadlines.
5. Keep AI payloads as read-only summaries of mechanics, not alternate rules.
