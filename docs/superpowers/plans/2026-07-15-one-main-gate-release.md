# One Main Gate Android 1.1.2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Generate one useful ordinary Main Gate per new daily cycle, preserve historical saves and Boss behavior, deploy the Edge Function, and ship Android 1.1.2.

**Architecture:** Keep the existing app/Edge/local fallback split. Replace the fixed four-slot planning contract with a continuity-first Main Gate plan, add a pure shared Edge helper for exact-one schema and ordinary proof normalization, and make the deterministic local library emit one focus-linked ordinary quest plus its existing scheduled Boss when applicable. Existing saved quest arrays continue through `normalizeSavedState` unchanged.

**Tech Stack:** Expo 54, React Native, TypeScript, Node test runner, Supabase Edge Functions/Deno, Google Gemini, GitHub Actions/Gradle.

## Global Constraints

- Preserve Android package `com.gatebound.app`, signing configuration, widget plugin, workflow secrets, artifact name, and APK path.
- Preserve Android 1.1.1 proof UI, local proof fallback, once-only completion, rejected drafts, good-faith review, and deterministic strict Boss proof.
- New AI and local cycles contain exactly one ordinary Main Gate; scheduled deterministic Boss behavior may add the Boss separately.
- Historical multi-quest saves remain readable and are never truncated.
- Expo/package version becomes `1.1.2`; Android `versionCode` becomes `6`.
- Deploy only `generate-daily-quests` and the shared modules bundled with it.

---

### Task 1: Lock the Main Gate planning and Edge contract

**Files:**
- Modify: `tests/system.test.ts`
- Create: `supabase/functions/_shared/ordinary-quest-contract.ts`
- Modify: `src/questMix.ts`
- Modify: `src/questPlanning.ts`
- Modify: `src/systemDirector.ts`
- Modify: `supabase/functions/_shared/quest-mix.ts`
- Modify: `supabase/functions/_shared/system-payload.ts`
- Modify: `supabase/functions/generate-daily-quests/index.ts`
- Modify: `tsconfig.test.json`

**Interfaces:**
- Produces: `ordinaryQuestResponseSchema`, `normalizeGeneratedOrdinaryQuests(...)`, `normalizeOrdinaryQuest(...)`, and a compact payload with `dailyMinutes`, `active_quests`, `recent_quests`, focus, and explicit goals.

- [ ] **Step 1: Write failing tests** asserting the schema has `minItems: 1` and `maxItems: 1`, verification has one item, Main Gate planning has no side/body slot mix, daily minutes and recent continuity are present, and invalid mixed/strict/multi-signal policies normalize to the note fallback.
- [ ] **Step 2: Run `npm run test:system`** and confirm the new assertions fail against the 1.1.1 contract.
- [ ] **Step 3: Implement the pure Edge contract helper** so ordinary policies are exactly one of self-check/note/timer/photo/screenshot, invalid output falls back to note/coach, one completion criterion is retained or derived, and only the first generated ordinary quest is accepted.
- [ ] **Step 4: Replace slot mixing with continuity priority** `unfinished or recent path -> focus -> explicit goal -> completion/failure sizing -> fallback`, pass exact `dailyMinutes`, and rewrite the Gemini instructions for one bounded action/outcome/criterion/proof mode.
- [ ] **Step 5: Run `npm run test:system`** and confirm the contract tests pass.

### Task 2: Make offline generation one continuity-first Main Gate

**Files:**
- Modify: `tests/system.test.ts`
- Modify: `src/localQuestTypes.ts`
- Modify: `src/localQuestLibrary.ts`
- Modify: `src/system.ts`

**Interfaces:**
- Consumes: profile focus/goals, recent quest title, compact memory, daily minutes, and the existing template/economy clamps.
- Produces: one ordinary `Quest` for normal/intro cycles, plus the unchanged deterministic Boss on its scheduled cycle.

- [ ] **Step 1: Write failing tests** for one local ordinary quest, focus/recent-path linkage, one proof signal, one completion criterion, one-quest clear, reset, REROLL, BREAKDOWN, and historical multi-quest normalization.
- [ ] **Step 2: Run `npm run test:system`** and confirm the new one-quest expectations fail.
- [ ] **Step 3: Implement the smallest local change** by selecting only the focus/recent path stat, using memory only to resize/clarify, returning one ordinary draft, preserving the scheduled Boss, and emitting one proof type and one `Done when ...` criterion.
- [ ] **Step 4: Run `npm run test:system`, `npm run test:mechanics-e2e`, and `npm run test:product-systems`** and fix only real regressions.

### Task 3: Update release metadata and singular copy

**Files:**
- Modify: `App.tsx`
- Modify: `src/screens/QuestsScreen.tsx`
- Modify: `app.json`
- Modify: `package.json`
- Modify: `package-lock.json`

**Interfaces:**
- Produces: Expo/package `1.1.2`, Android `versionCode: 6`, and zero/one/many-safe UI copy without navigation or layout changes.

- [ ] **Step 1: Change only plural-assumption copy** such as “quest set” and “quests generated” to Gate/Main Gate wording while retaining list rendering for historical cycles.
- [ ] **Step 2: Set the exact release versions** and confirm `expo.android.package` remains `com.gatebound.app`.
- [ ] **Step 3: Run `npm run typecheck` and `npm run verify:expo`** and require both to pass.

### Task 4: Deploy and verify the Edge Function

**Files:**
- No repository file changes beyond Tasks 1-3.

**Interfaces:**
- Deploys: `generate-daily-quests` with its imported `_shared` dependencies to the linked Supabase project.

- [ ] **Step 1: Discover the CLI version/help and linked project reference** without printing secrets.
- [ ] **Step 2: Run `supabase functions deploy generate-daily-quests`** with the supported project/API flags.
- [ ] **Step 3: Verify deployment metadata and use an existing authenticated, non-destructive supported request when credentials permit; otherwise record the exact missing credential and command without claiming runtime success.**

### Task 5: Verify, review, commit, push, and build Android

**Files:**
- Review every changed file; do not alter `.github/workflows/android-apk.yml` or signing assets.

**Interfaces:**
- Produces: pushed branch/SHA and a successful `gatebound-release-apk` Actions artifact at `android/app/build/outputs/apk/release/*.apk`.

- [ ] **Step 1: Run the required five commands** (`typecheck`, three test suites, `verify:expo`) and the Android widget verification.
- [ ] **Step 2: Check Expo prebuild output, package/application ID, generated signing hook compatibility, workflow syntax, and final diff scope.**
- [ ] **Step 3: Perform an independent code review and resolve findings.**
- [ ] **Step 4: Commit the tested release, push `codex/quest-generation-release-1.1.2`, trigger the Android workflow, and monitor it through artifact upload.**
- [ ] **Step 5: Report exact branch/SHA, deployment/build evidence, artifact, and manual install-over-1.1.1 QA without claiming an unperformed phone test.**
