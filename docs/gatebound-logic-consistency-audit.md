# Gatebound Logic Consistency Audit

Last updated: 2026-06-04
Checkpoint base: `9d4b5fc test: add Gatebound mechanics contract e2e`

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

### Gate Time Auto Rollover

- The saved local Gate Time now controls when a completed or closed quest board can automatically generate the next cycle.
- Auto generation waits until the next saved Gate Time, skips active pending quests, and runs only once per gate window.
- Auto-generated quest deadlines are anchored to the Gate Time, so a late app open does not drift the next cycle later.
- The reminder toggle only controls phone alerts; the saved Gate Time remains the local rollover schedule even when alerts are off.
- If the app is open across Gate Time, a local timer checks the rollover. If the app is reopened later, the active-app check refreshes the same saved schedule.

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

### Supabase Mutation Functions

- Remote mutation functions previously mirrored local reward basics, but the current Stamina/resource/title pass should be treated as phone-authoritative until those functions are refreshed and transaction-tested.
- `complete-quest` and `run-daily-reset` no longer spend MP for quest completion or reset penalties. MP remains the System skill currency in `use-skill`.
- Because profile scalar rows still do not expose Stamina/max Stamina or reliable equipped-title state, `complete-quest` and `run-daily-reset` are projection-only/stale and must not be wired as authoritative mechanics.
- `syncCompleteQuest` and `syncDailyReset` intentionally skip those remote functions so future app code does not accidentally bypass the local HP/MP/Stamina contract in `src/system.ts`.
- `allocate-level-up` now validates exact point spend, available balances, stat clamp, and skill max level before applying allocation.
- Local daily reset now resets boss streak when an unfinished boss quest fails, matching single boss failure behavior.

### Mechanics Contract Coverage

- `tests/mechanics-e2e.test.ts` now covers high-signal local mechanics chains and is included in `npm run verify:expo`.
- `tests/system.test.ts` now covers multi-evidence proof storage/backfill, Stamina mutation and recovery, shielded resource penalties, explicit equipped title behavior, and skill level scaling.

### Proof Evidence Contract

- Local proof now supports note, optional timer, and up to 3 image evidence items.
- Legacy `photo_path` remains readable as the first uploaded proof image.
- Remote proof files are represented by `proof_submission_evidence`; local phone file URIs are not meant to become durable backend data.

### Local Resource Contract

- HP is the survivability/consequence meter.
- MP is the System skill currency.
- Stamina is the daily effort capacity.
- VIT increases max HP and reduces HP damage; INT increases max MP and lowers skill costs; STR/AGI increase max Stamina, and AGI also lowers cooldowns.
- `BREAKDOWN`, `REROLL`, and `TIME_EXTEND` return without MP spend when no pending quest/deadline can be changed.

## Current Source Of Truth

The app is currently local-first. The phone-side state in `src/system.ts` is the actual mechanics engine for normal use:

- completing quests
- applying reset penalties
- using skills
- recovering MP and Stamina
- calculating level and rank
- deriving HP/MP/Stamina caps from stats
- equipping titles
- applying title/skill/class rewards
- preserving local state

Cloud backup exists, and AI functions read compact context, but the main app does not currently call remote mutation functions for quest completion or daily reset. Remote skill use can still spend MP when explicitly invoked because MP is the skill currency.

## Remaining Caveats Before Remote Mechanics Sync

### Remote Title Effects Are Still Missing

The current remote schema does not have a reliable unlocked-title state. Because of that:

- `complete-quest` cannot apply the local `THE_PERSISTENT` XP multiplier.
- `run-daily-reset` cannot apply the local equipped-title `IRON_WILL` HP damage resistance.

Do not invent title effects remotely until title ownership is stored in the database or backed up in a queryable state.

### Mutation Functions Are Still Multi-Write

The Edge Functions now check more errors, but they still perform several database writes without a single transaction/RPC.

Risk:

- a mid-function failure can leave partial remote state changes
- this matters if remote mechanics become authoritative

Future hardening should move each mutation into a transaction-safe Postgres RPC or an equivalent server-side transaction pattern.

### Remote Stamina Scalars Are Still Missing

The scalar `profiles` schema still has HP and MP, but not Stamina/max Stamina or equipped-title fields. Until that changes:

- do not subtract MP to represent quest effort or reset fatigue
- do not fake Stamina in `active_effects`
- do not make `complete-quest` or `run-daily-reset` authoritative from app code
- use cloud `system_state` backup as the durable full-state source

### Function Tests Are Still Thin

The app has local system tests and Deno syntax checks, but there are not yet durable Edge Function behavior tests with seeded database state.

Add function-level tests before treating remote mutations as production-authoritative mechanics.

### `dailyResetHour` Is Now Mostly Legacy State

`dailyResetHour` still exists in local state and the database schema, but the current product rule is a 24-hour quest window from cycle creation. It is not driving the countdown anymore.

Options:

- keep it as legacy/internal until a future "fixed daily reset time" setting is designed
- remove it in a later schema/state cleanup
- repurpose it only if the product intentionally returns to a fixed reset hour

Do not mix it back into active deadline calculation without changing tests and copy together.

## Recommended Next Pass

1. Decide whether cloud should be a backup layer or a second mechanics engine.
2. If backup-only: keep remote mutation functions deployed but do not wire them into the primary local flow.
3. If server mechanics: move multi-write mutations into transaction-safe RPCs.
4. Keep `npm run verify:expo` as the local gate before mechanics commits.
5. Keep AI payloads as read-only summaries of mechanics, not alternate rules.
