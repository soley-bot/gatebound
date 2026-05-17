# Gatebound System Roadmap

Last updated: 2026-05-16  
Current checkpoint: `d2250bc feat: make system ai context smarter`

## Product Intent

Gatebound is a local-first self-improvement RPG where the public app identity is **Gatebound** and the in-world AI entity is **The System**.

The end goal is to make the app feel like a manhwa-style System is watching the user's behavior, assigning trials, judging proof, evolving titles/classes/skills, and giving direction. The important product rule is:

**The AI should feel in control of the experience, but deterministic code must control the mechanics.**

That means the user should feel like The System is alive, smart, and personal. Under the hood, code still protects XP, stats, rank, penalties, unlocks, limits, privacy, and cost.

## What The App Can Do Now

### Core Progression

- Create a zero-input starter profile so the user can begin without filling a long form.
- Let the user choose System personality: Monarch, Tactician, Mentor, or Rival.
- Track rank, level, XP, HP, MP, stats, titles, skills, proof streaks, daily streaks, boss streaks, and completed cycles.
- Generate daily quests locally and through remote AI.
- Keep public/non-allowlisted local mode playable without remote AI.
- Provide enough deterministic local quest, proof, reset, reward, boss, and evolution variation for roughly 7-14 days of early use.
- Complete quests, gain XP, level up, allocate stat points, and unlock skill points.
- Apply daily reset consequences for unfinished quests.
- Stop the daily timer when all daily quests are complete.
- Keep progress local-first on the phone, with cloud sync/back-up as an option.

### AI Features

- AI can generate daily quests using compact game context.
- AI can explain why a quest was assigned.
- AI can review proof and return clearer proof quality:
  - accepted strong proof
  - accepted but weak proof
  - needs more detail
  - rejected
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

- Optional photo proof through camera/media picker.
- Optional local notification reminder.
- Opening flow can request optional camera, photo, and reminder access without blocking the first quest.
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
- Status page shows compact rank, resources, awakening unlocks, current mission, attributes, and class path.
- Player-facing copy uses The System language; implementation may still use AI internally for remote generation, review, and flavoring.
- Skills page shows titles, skills, branches, and evolution signals.
- Chat page is more compact and normal-chat friendly.
- Settings includes account/back-up, System personality, phone reminders, and app/about panels.
- Share cards hide private proof, private goals, email, photos, and chat text by default.

## Deterministic Code Owns

These parts must stay deterministic and testable. AI should not directly control them.

### Mechanics

- XP rewards and XP ranges.
- Level calculation.
- Rank calculation.
- HP, MP, max HP, max MP.
- Stat values and stat point allocation.
- Skill point allocation.
- Skill costs.
- Skill cooldowns.
- Skill activation rules.
- Quest completion state.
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

Run a full APK pass on the real Android phone:

- first launch
- awakening flow
- keyboard in manual setup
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

### 2. Edge Function Deployment Check

Confirm these Supabase Edge Functions are deployed and current:

- `system-chat`
- `review-proof`
- `generate-daily-quests`
- `generate-system-directive`
- `generate-reward-flavor`
- `generate-system-evolution`
- `generate-boss-gate`

### 3. AI Account Gating

Because the app uses the owner's API budget, AI features need strong gating:

- allowlist approved emails
- block AI calls for non-approved accounts
- show a clean message when AI is locked
- keep local mode playable and varied without AI for roughly 7-14 days
- separate free/local features from paid/remote AI features
- cap or deny remote System calls for public/non-allowlisted users before any API spend
- make locked remote features feel like "The System is sealed" without implying local mechanics are broken

### 4. Public Local Mode Depth

Public/non-allowlisted users should get a real local Gatebound loop before remote System access:

- rotate deterministic quest templates across stats, effort levels, proof types, and recovery days
- vary local reward flavor, title hints, skill hints, and boss gate flavor without AI
- keep proof validation local and rule-based when remote review is locked
- show clear local progress, streaks, resets, and unlock hints for roughly 7-14 days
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

The app has internal memory, but the user should see a simple version:

- best completion time
- strongest habit
- repeated blocker
- preferred proof type
- what The System is watching next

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

### Slice 1: AI Access Control

Goal: protect API cost before wider testing.

- Add remote allowlist checks for all AI functions.
- Add local UI copy for locked AI.
- Keep local mode working.
- Test with approved and non-approved accounts.

### Slice 2: Smart Chat Actions

Goal: make chat useful.

- Add action cards from chat responses.
- Let user approve local actions.
- Implement quest split, proof draft, next quest, and tomorrow focus.

### Slice 3: Boss Gate Product Moment

Goal: make the app feel viral and exciting.

- Create boss reveal modal.
- Add boss completion share card.
- Add boss log timeline.
- Add rare title/class hint after boss clear.

### Slice 4: System Memory UI

Goal: make the AI feel like it remembers the user.

- Add compact "The System remembers" panel.
- Explain memory in simple English.
- Let user reset local memory if needed.

### Slice 5: Public Beta Hardening

Goal: make it safe to share with a few testers.

- Real phone QA.
- Edge Function deploy check.
- Play Store/internal test track setup.
- Privacy policy.
- Crash/error monitoring.
