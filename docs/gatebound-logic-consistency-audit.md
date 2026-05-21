# Gatebound Logic Consistency Audit

Last updated: 2026-05-21
Checkpoint base: `15f69d8 fix: audit mechanics consistency`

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

- `complete-quest` now mirrors local reward basics: clamped XP, Overdrive, level calculation, HP/MP changes, proof streak, daily clear, boss streak, rank recalculation, and allocation merge behavior.
- `use-skill` now mirrors local INT MP discount, AGI cooldown reduction, Time Extend, Breakdown, Reroll, Shield, and Overdrive behavior more closely.
- `run-daily-reset` now mirrors local expired-quest reset penalties more closely: shielded quest ordering, XP loss, stat loss, HP/MP loss, level/rank recalculation, boss streak reset, and selected expired quest updates.
- `allocate-level-up` now validates exact point spend, available balances, stat clamp, and skill max level before applying allocation.
- Local daily reset now resets boss streak when an unfinished boss quest fails, matching single boss failure behavior.

## Current Source Of Truth

The app is currently local-first. The phone-side state in `src/system.ts` is the actual mechanics engine for normal use:

- completing quests
- applying reset penalties
- using skills
- calculating level and rank
- applying title/skill/class rewards
- preserving local state

Cloud backup exists, and AI functions read compact context, but the main app does not currently call remote mutation functions for quest completion, skill use, or daily reset.

## Remaining Caveats Before Remote Mechanics Sync

### Remote Title Effects Are Still Missing

The current remote schema does not have a reliable unlocked-title state. Because of that:

- `complete-quest` cannot apply the local `THE_PERSISTENT` XP multiplier.
- `run-daily-reset` cannot apply the local `IRON_WILL` penalty resistance.

Do not invent title effects remotely until title ownership is stored in the database or backed up in a queryable state.

### Mutation Functions Are Still Multi-Write

The Edge Functions now check more errors, but they still perform several database writes without a single transaction/RPC.

Risk:

- a mid-function failure can leave partial remote state changes
- this matters if remote mechanics become authoritative

Future hardening should move each mutation into a transaction-safe Postgres RPC or an equivalent server-side transaction pattern.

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
4. Add a small "mechanics contract" test set for XP, reset, skill cost, cooldown, rank, and deadlines.
5. Keep AI payloads as read-only summaries of mechanics, not alternate rules.
