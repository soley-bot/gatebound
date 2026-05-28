# Gatebound System Roadmap

Last updated: 2026-05-28
Current checkpoint: mechanics completion pass - multi-evidence proof, Stamina, explicit equipped titles, and expanded mechanics tests
Latest APK workflow run: `25988608216` passed and uploaded `gatebound-release-apk`.

## Product Intent

Gatebound is a local-first self-improvement RPG where the public app identity is **Gatebound** and the in-world AI entity is **The System**.

The end goal is to make the app feel like a manhwa-style System is watching the user's behavior, assigning trials, judging proof, evolving titles/classes/skills, and giving direction. The important product rule is:

**The AI should feel in control of the experience, but deterministic code must control the mechanics.**

That means the user should feel like The System is alive, smart, and personal. Under the hood, code still protects XP, stats, rank, penalties, unlocks, limits, privacy, and cost.

## What The App Can Do Now

### Core Progression

- Create a zero-input starter profile so the user can begin without filling a long form.
- Let the user choose System personality: Monarch, Tactician, Mentor, or Rival.
- Track rank, level, XP, HP, MP, Stamina, stats, titles, equipped title, skills, proof streaks, daily streaks, boss streaks, and completed cycles.
- Generate daily quests locally and through remote AI.
- Keep public/non-allowlisted local mode playable without remote AI.
- Provide enough deterministic local quest, proof, reset, reward, boss, and evolution variation for roughly 7-14 days of early use.
- Start from a single awakening quest instead of a full generic quest board.
- Let the early interface evolve as the player progresses instead of exposing every surface at first launch.
- Complete quests, gain XP, level up, allocate stat points, and unlock skill points.
- Apply daily reset consequences for unfinished quests.
- Stop the daily timer when all daily quests are complete.
- Keep progress local-first on the phone, with manual cloud back-up and cloud restore prompts after sign-in.
- Avoid completing quests or granting XP unless proof is accepted and linked to an AI proof record or deterministic local-rule check.
- Convert System proof instructions into an adaptive checklist so easy quests stay light and hard/high-stake quests require clearer proof.
- Treat MP as System skill currency and Stamina as daily effort capacity. Quest completion spends Stamina, not MP.
- Derive max HP from VIT, max MP from INT, and max Stamina from STR/AGI.
- Keep `BREAKDOWN`, `REROLL`, and `TIME_EXTEND` from spending MP when no pending quest/deadline can actually change.
- Mechanics E2E coverage is now part of `npm run verify:expo`; the baseline contract checkpoint was committed as `9d4b5fc`.

### AI Features

- AI can generate daily quests using compact game context.
- AI quest generation now receives an explicit quest mix: focus remains primary, side goals add variety, and one slot can target body or weak-stat work.
- AI can explain why a quest was assigned.
- AI can review proof and return clearer proof quality:
  - accepted strong proof
  - accepted but weak proof
  - needs more detail
  - rejected
- AI proof reviews now return/stash proof attempt metadata so the database can show retries and final accepted proof links.
- Proof review accepts the local beta evidence contract: note, optional timer, and up to 3 image evidence items while keeping legacy `photo_path` readable.
- AI chat can answer normally while staying in The System personality.
- AI chat can return safe local action suggestions.
- AI can generate System directives after major events:
  - quest completed
  - level up
  - title unlocked
  - daily reset
  - proof reviewed
  - daily clear
- AI can flavor deterministic rewards without changing mechanics.
- AI can rename/flavor class evolution and skill evolution after deterministic triggers.
- AI can flavor boss gates after deterministic boss quests are created.
- Remote AI access is gated by server allowlist and daily caps before API spend.
- Non-allowlisted accounts fall back to local System behavior instead of failing the core loop.
- AI has compact memory signals:
  - preferred quest stats
  - avoided quest stats
  - preferred proof types
  - motivating tone
  - repeated blockers
  - failure reasons
  - best completion hour
  - proof quality trend

### Phone Features

- Optional proof evidence through camera/media picker, capped at 3 images per proof attempt.
- Proof UI shows required, recommended, and optional proof items before submission.
- Proof UI shows local-only, uploaded, failed-upload, retry, remove, and evidence count states.
- Optional local notification reminder.
- Opening flow can request optional camera, photo, and reminder access without blocking the first quest.
- Settings includes permission recovery for camera, photos, and alerts if the user declines at first launch.
- Reminder time can be changed in Settings.
- Haptics for local feedback.
- Native share card preview and sharing support.
- Phone capability model tells AI what it may and may not use.
- Calendar and health data are explicitly locked for later.

### UI / Identity

- App identity is Gatebound.
- Main in-world header remains THE SYSTEM.
- Gate Sigil app icon, splash, adaptive icon, and favicon exist.
- Opening flow uses Awakening Contract language.
- Status, Quests, Skills, Chat, Log, and Settings screens exist.
- Status page shows compact rank, resources, awakening unlocks, current mission, attributes, class path, and local memory signals.
- Player-facing copy uses The System language; implementation may still use AI internally for remote generation, review, and flavoring.
- Skills page shows titles, explicit equipped title state, active skills, passive System artifacts, branches, and evolution signals.
- Chat page is more compact and normal-chat friendly.
- Settings includes account/back-up, System personality, phone reminders, and app/about panels.
- Dev/admin Settings can manage the remote System allowlist.
- Player/local accounts only see necessary settings in the current beta.
- Share cards hide private proof, private goals, email, photos, and chat text by default.

### Build And Delivery

- The repo stays Expo-managed; generated `android/` remains untracked.
- Manual GitHub Actions APK builds are available through `.github/workflows/android-apk.yml`.
- CI uses Node 20, Java 17, `npm run verify:expo`, `expo prebuild --platform android --clean --no-install`, release signing from GitHub Secrets, and `assembleRelease`.
- The last GitHub Actions build succeeded on commit `7adff9f`.
- Expo/Appflow are no longer the default path for small internal APK builds.

## Deterministic Code Owns

These parts must stay deterministic and testable. AI should not directly control them.

### Mechanics

- XP rewards and XP ranges.
- Level calculation.
- Rank calculation.
- HP, MP, Stamina, max HP, max MP, max Stamina.
- Stat values and stat point allocation.
- Equipped title state and title mechanical effects.
- Skill point allocation.
- Skill costs.
- Skill cooldowns.
- Skill level scaling for Reroll, Shield, Overdrive, Time Extend, and Breakdown.
- Skill activation rules.
- Quest completion state.
- Adaptive proof checklist rules.
- Evidence item cap, legacy proof photo backfill, and private proof path ownership.
- Accepted proof record requirement for remote quest completion.
- Quest failure state.
- Daily reset timing.
- Daily reset penalties.
- Boss streak count.
- Proof streak count.
- Daily streak count.
- Completed cycle count.

### Unlock Rules

- When a title unlocks.
- When a skill unlocks.
- When a class evolution candidate appears.
- When a skill evolution candidate appears.
- When a boss gate appears.
- When share cards become available.
- Whether an AI reward flavor can apply to a reward.

### Safety, Privacy, And Cost

- AI daily limits.
- Account allowlist/gating for AI features.
- Admin-only allowlist management.
- Remote proof photo path ownership.
- Compact payload budget.
- Removal of raw history from AI payloads.
- No raw proof note memory.
- No private proof in share cards.
- No AI-created medical, legal, financial, or safety guarantees.
- No AI changes to XP, rank, penalties, unlocks, prices, cooldowns, or deadlines.

## AI Currently Controls

AI controls the feeling and guidance layer, not the core mechanics.

### AI Can Create Or Rewrite

- Quest titles, descriptions, proof instructions, and short reasons.
- System chat replies.
- Proof review feedback.
- System directive title/message/next action/unlock hint.
- Narrative protocol fields:
  - current arc
  - hidden trial
  - quest doctrine
  - skill tree focus
  - system voice
- Reward names, icons, descriptions, and flavor effect text.
- Class path name and branch flavor after deterministic class trigger.
- Skill branch name/flavor after deterministic skill trigger.
- Boss gate title, brief, warning, and flavor after deterministic boss trigger.

AI output must be treated as presentation/flavor unless the deterministic app code has already validated the mechanic.

### AI Can Suggest

- Which quest to do next.
- How to split a quest.
- How to draft proof.
- How to prepare tomorrow's focus.
- What stat means.
- Why a quest was assigned.
- How to recover after a missed quest.

### AI Cannot Do Directly

- Add XP.
- Remove XP.
- Change stats.
- Change rank.
- Change level.
- Mark quests complete without deterministic validation.
- Create real unlocks without deterministic trigger.
- Create penalties.
- Change reset time by itself.
- Read calendar, health, files, apps, or notifications.
- Use photos unless the user attaches one as proof.
- Spend API cost for users who are not allowed.

## What Still Needs To Be Done

### 1. Real Phone QA

Run a full pass on the GitHub Actions release APK:

- first launch
- awakening flow
- keyboard in awakening/profile prompts
- keyboard in chat
- keyboard in proof modal
- photo proof
- System proof check
- local fallback proof completion
- level-up modal
- share card modal
- notification permission
- safe area spacing
- bottom navigation spacing
- sign-out then sign-in restore prompt
- keep-local vs restore-cloud conflict choice
- non-allowlisted player mode

### 2. Edge Function Deployment Check

Confirm these Supabase Edge Functions are deployed and current:

- `admin-ai-allowlist`
- `system-chat`
- `review-proof`
- `generate-daily-quests`
- `generate-system-directive`
- `generate-reward-flavor`
- `generate-system-evolution`
- `generate-system-protocol`
- `generate-boss-gate`

### 3. AI Access Control Hardening

The first access-control layer exists. It still needs a deployment and abuse-hardening pass:

- confirm all AI functions use `requireAiAccess`
- confirm all AI functions use global daily cap checks
- confirm admin allowlist works from a real phone account
- confirm non-approved accounts cannot spend remote AI calls
- make the locked remote state feel more like a sealed System feature, not an app error
- add logging/monitoring for denied, capped, and failed System calls

### 4. Public Local Mode Depth And Replayability

The local loop is now more varied, but it needs more replay value after the first 7-14 days:

- add more long-tail quest templates and weekly arcs
- add deterministic local events after repeated streaks/failures
- make the first week feel like awakening, not a productivity checklist
- keep local proof validation rule-based and understandable
- preserve the boundary that local variety changes presentation and selection, not protected mechanics

### 5. Better Chat Actions

Chat should move from "answering" to "doing safe local actions."

Next safe actions:

- recommend next quest
- split selected quest into smaller steps
- draft proof note
- explain stat
- prepare tomorrow focus
- open relevant screen
- summarize today's risk

The AI can suggest the action, but the app should require deterministic validation before changing state.

### 6. Stronger Boss Gate Experience

Boss gates exist, but they need a bigger product moment:

- special reveal modal
- boss warning state
- boss completion result
- rare glow/effect
- share card variant
- boss history in Log
- deterministic boss unlock ladder

### 7. System Memory UI

The app has internal memory, but it should stay mostly behind the scenes. The user only needs a simple version:

- best completion time
- strongest habit
- repeated blocker
- preferred proof type
- what The System is watching next
- a clear reset/forget option if needed

This should be compact and easy to understand.

### 8. Better Evolution Journey

Class/title/skill evolution exists, but it should become a clearer loop:

- show current class path
- show next possible path as `???`
- show simple clues
- reveal title/class/skill with animation
- keep deterministic trigger visible enough to feel fair
- let AI flavor the reveal after the app confirms the unlock

### 9. Daily And Weekly Judgment

Daily clear recap exists. It should become more useful:

- what improved today
- what failed today
- what pattern The System detected
- tomorrow's warning
- one recommended first quest
- weekly summary after several cycles

### 10. Copy Simplification

The style should stay cool, but some words need simpler English.

Prefer:

- quest
- mission
- proof
- next step
- path
- rank
- daily reset

Avoid unless needed:

- calibration
- protocol
- artifact
- directive
- transmission
- operator
- resonance
- comprehensive

### 11. Store Readiness

Before public release:

- privacy policy
- terms
- Play Store listing copy
- screenshots
- app icon final check
- crash reporting
- analytics
- data deletion path
- AI cost monitoring
- abuse/rate-limit handling

### 12. Build Pipeline Maintenance

The GitHub Actions APK path works, but it needs small maintenance before it becomes the long-term default:

- monitor GitHub's Node 20 Actions deprecation warning
- consider moving the workflow runtime/actions to Node 24-compatible defaults before June 2026
- add a short build guide for downloading and installing the APK artifact
- later add an AAB/Play Store lane if public release moves beyond direct APK testing

### 13. Profile And Attribute Simplification

The early profile model still has older concepts that should be reviewed before wider testing:

- reduce or remove beginner/intermediate/advanced as a player-facing idea
- make sure starting attributes are intentionally low and do not create harder starter quests
- keep internal System memory behind the scenes unless it helps the player
- make the profile focus and first gate interaction clear when the user changes one but not the other
- avoid showing raw AI/system implementation language in player-facing copy

## End Goal: A Real System Feeling

The long-term target is:

**The user opens Gatebound and feels like The System already knows their current path, pressure, habits, and risk.**

The ideal loop:

1. The System observes local progress and compact memory.
2. The System assigns quests based on recent behavior.
3. The user submits proof.
4. The System judges proof quality.
5. Deterministic code grants or withholds mechanics.
6. The System explains the result.
7. Titles, classes, skills, and boss gates evolve.
8. The user receives shareable proof of growth.
9. Tomorrow's quests become more personal.

The AI should increasingly feel like the director of the journey. The app code remains the rule engine.

## Recommended Next Build Slices

### Slice 1: Real Phone Release APK QA

Goal: prove the current APK is usable outside dev tooling.

- Install the GitHub Actions APK.
- Test first launch, permissions, awakening, quest proof, local fallback, cloud backup, sign-out/sign-in restore, and Settings.
- Test one allowlisted account and one normal player account.
- Record any native-only layout, keyboard, permission, or restore bugs.

### Slice 2: Edge Function Deployment And Access Audit

Goal: make sure production cloud behavior matches the repo.

- Deploy/check all Supabase functions.
- Verify allowlist gating on every remote System function.
- Verify proof upload path ownership.
- Verify caps and friendly failure messages.
- Confirm non-allowlisted accounts stay in local mode.

### Slice 3: Profile And Awakening Simplification

Goal: make the first session simple, fair, and replayable.

- Remove player-facing beginner/intermediate/advanced language if it is not needed.
- Confirm starter attributes begin at an intentionally low baseline.
- Clarify how profile focus, first gate, current arc, and quest focus interact.
- Hide raw memory/system internals unless the player can act on them.

### Slice 4: Smart Chat Actions

Goal: make chat useful.

- Add action cards from chat responses.
- Let user approve local actions.
- Implement quest split, proof draft, next quest, and tomorrow focus.

### Slice 5: Boss Gate Product Moment

Goal: make the app feel viral and exciting.

- Create boss reveal modal.
- Add boss completion share card.
- Add boss log timeline.
- Add rare title/class hint after boss clear.

### Slice 6: System Memory UI

Goal: make the AI feel like it remembers the user.

- Add compact "The System remembers" panel. `Done: Status now shows best window, strong signal, watched risk, and proof pattern.`
- Explain memory in simple English. `Partially done: the panel uses plain labels and summary copy; deeper explanations can still improve Settings or onboarding.`
- Let user reset local memory if needed.

### Slice 7: Public Beta Hardening

Goal: make it safe to share with a few testers.

- Real phone QA.
- Edge Function deploy check.
- Play Store/internal test track setup.
- Privacy policy.
- Crash/error monitoring.
