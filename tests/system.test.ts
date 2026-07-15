import {
  SkillKey,
  GameState,
  QuestCompletionProof,
  AWAKENING_QUEST_ID,
  applySystemEvolutionFlavor,
  applyBossGateFlavor,
  applySystemRewardFlavor,
  allocateLevelUp,
  buildSystemContext,
  canAllocateSkillPoint,
  calculateCycleDeadline,
  calculateLevel,
  completeQuest,
  createAwakeningState,
  createEmptyState,
  createSystemProtocol,
  createStarterProfile,
  equipTitle,
  failQuest,
  getBossGateFlavorCandidates,
  getBossGateLadder,
  getClassPathSignal,
  getCompletionStaminaCost,
  getLivingArcSignal,
  getMechanicModifiers,
  getQuestCompletionRestore,
  getNewlyUnlockedTitles,
  getSystemEvolutionCandidates,
  getSkillEffectSummary,
  getSkillUnlockClue,
  getRecoveredMp,
  getRecoveredStamina,
  getStatBand,
  getSystemMemoryPanelItems,
  getSystemMemorySummary,
  getTitleUnlockClue,
  getTitleProgress,
  initializeProfile,
  initializeProfileWithQuests,
  normalizeProfile,
  normalizeSavedState,
  normalizeSystemProtocol,
  recordProofReview,
  regenerateQuests,
  runDailyReset,
  useSkill,
} from '../src/system';
import { passiveSkillDropPools, titleDropPools } from '../src/systemCatalog';
import {
  applySystemDirective,
  buildCompactAiPayload,
  buildSystemEventPayload,
  createFallbackSystemDirective,
  normalizeSystemDirective,
} from '../src/systemDirector';
import { buildDailyQuestPlanningPayload, takeGeneratedMainGate } from '../src/questPlanning';
import { normalizeChatResponse } from '../src/chatActions';
import {
  editProofAfterReview,
  normalizeProofReview,
  presentProofReviewResult,
  resolveProofCompletionResult,
  type ProofReviewPresentationState,
} from '../src/proofReview';
import { buildShareCardData, getShareCardReason } from '../src/shareCard';
import { proofStatusMeta } from '../src/proofStatus';
import { buildLogFeed } from '../src/logFeed';
import { getSettingsAccess } from '../src/settingsAccess';
import { getStatImpact } from '../src/statImpact';
import { shouldRunDailyReset } from '../src/hooks/useDailyResetCheck';
import { buildPhoneCapabilityAiContext, getPhoneCapabilityModel } from '../src/phoneCapabilities';
import { buildProofChecklist } from '../src/proofRequirements';
import {
  buildProofFormModel,
  normalizeQuestProofPolicy,
  reviewProofLocally,
} from '../src/proofPolicy';
import {
  canBackupCloudState,
  canImplicitlyBackupCloudState,
  getCloudStateSyncAction,
  shouldRestoreCloudState,
} from '../src/cloudState';
import {
  getAwakeningPhase,
  getAwakeningQuestModalPresentation,
  getUnlockedTabs,
} from '../src/awakeningProgression';
import {
  getLatestGateOpenAt,
  getNextGateOpenAt,
  shouldAutoGenerateQuestCycle,
} from '../src/gateRollover';
import { getSystemTheme, systemThemes } from '../src/systemTheme';
import { buildLocalQuestDrafts } from '../src/localQuestLibrary';
import { getLocalQuestArcPlan, getRepeatedFailureEvent } from '../src/localQuestArcs';
import {
  normalizeGeneratedOrdinaryQuests,
  ordinaryQuestResponseSchema,
  sortQuestRecordsByRecency,
} from '../supabase/functions/_shared/ordinary-quest-contract.js';

const assert = {
  equal(actual: unknown, expected: unknown) {
    if (actual !== expected) {
      throw new Error(`Expected ${String(expected)}, received ${String(actual)}`);
    }
  },
  ok(value: unknown) {
    if (!value) {
      throw new Error(`Expected truthy value, received ${String(value)}`);
    }
  },
  deepEqual(actual: unknown, expected: unknown) {
    const actualJson = JSON.stringify(actual);
    const expectedJson = JSON.stringify(expected);
    if (actualJson !== expectedJson) {
      throw new Error(`Expected ${expectedJson}, received ${actualJson}`);
    }
  },
  throws(fn: () => unknown) {
    let threw = false;
    try {
      fn();
    } catch {
      threw = true;
    }
    if (!threw) {
      throw new Error('Expected function to throw');
    }
  },
};

function activeState() {
  return initializeProfile({
    name: 'Dara',
    focus: 'build The System',
    goals: ['ship AI quests', 'train every day', 'show proof'],
    systemPersona: 'TACTICIAN',
    baseline: 'intermediate',
    pressureLevel: 'standard',
    dailyMinutes: 60,
    proofStyle: 'mixed',
  });
}

function withQuestCopies(state: GameState, count: number): GameState {
  return {
    ...state,
    quests: Array.from({ length: count }, (_, index) => ({
      ...state.quests[index % state.quests.length],
      id: `${state.quests[index % state.quests.length].id}-copy-${index + 1}`,
    })),
  };
}

function acceptedProof(overrides: Partial<QuestCompletionProof> = {}): QuestCompletionProof {
  return {
    decision: 'accepted',
    note: 'Completed the quest with clear proof.',
    quality: 'accepted_strong',
    suggestedNextProof: 'Keep using this proof style.',
    reviewSource: 'local_rule',
    hasLocalPhoto: false,
    ...overrides,
  };
}

function completeWithProof(state: GameState, questId: string, proof: Partial<QuestCompletionProof> = {}) {
  return completeQuest(state, questId, acceptedProof(proof));
}

function test(name: string, fn: () => void) {
  try {
    fn();
    console.log(`PASS ${name}`);
  } catch (error) {
    console.error(`FAIL ${name}`);
    throw error;
  }
}

test('completeQuest creates mandatory level-up allocation rewards', () => {
  const state = activeState();
  const completed = completeWithProof(state, state.quests[0].id);

  assert.equal(completed.level, 1);
  assert.equal(completed.unallocatedStatPoints, 0);

  const leveled = completeWithProof(
    {
      ...state,
      xp: 260,
      level: 1,
      quests: [{ ...state.quests[0], xpReward: 80, status: 'pending' }],
    },
    state.quests[0].id,
  );

  assert.equal(leveled.level, 2);
  assert.equal(leveled.unallocatedStatPoints, 3);
  assert.equal(leveled.unallocatedSkillPoints, 0);
  assert.equal(leveled.pendingAllocation?.level, 2);
  assert.equal(leveled.pendingAllocation?.statPoints, 3);
});

test('settings access exposes full controls only for developer accounts', () => {
  assert.equal(getSettingsAccess('143Jester@gmail.com').mode, 'developer');
  assert.equal(getSettingsAccess('jesterheng@gmail.com').isDeveloperMode, true);
  assert.equal(getSettingsAccess('player@example.com').mode, 'player');
  assert.equal(getSettingsAccess(null).mode, 'local');
});

test('cloud restore fills an empty local state without overwriting local progress', () => {
  const empty = createEmptyState();
  const remote = activeState();

  assert.equal(shouldRestoreCloudState(empty, remote), true);
  assert.equal(shouldRestoreCloudState(remote, empty), false);
  assert.equal(shouldRestoreCloudState(remote, { ...remote, level: remote.level + 1 }), false);
});

test('cloud sync prompts for non-empty differing account state instead of choosing by progress score', () => {
  const starter = activeState();
  const questComplete = completeWithProof(starter, starter.quests[0].id);
  const skillAllocated = allocateLevelUp({
    ...questComplete,
    level: 3,
    unallocatedStatPoints: 3,
    unallocatedSkillPoints: 1,
    pendingAllocation: {
      id: 'test-allocation',
      level: 3,
      statPoints: 3,
      skillPoints: 1,
      completed: false,
    },
  }, {
    stats: { STR: 1, INT: 1, SNS: 1 },
    skillKeys: ['SHIELD'],
  });

  assert.equal(getCloudStateSyncAction(starter, skillAllocated), 'prompt');
  assert.equal(getCloudStateSyncAction(skillAllocated, starter), 'prompt');
  assert.equal(getCloudStateSyncAction(skillAllocated, skillAllocated), 'none');
  assert.equal(canBackupCloudState(createEmptyState()), false);
  assert.equal(canBackupCloudState(skillAllocated), true);
});

test('cloud sync handles awakening progress without overwriting stronger state silently', () => {
  const localFresh = createAwakeningState(createStarterProfile());
  const cloudFresh = { ...localFresh };
  const cloudAwakened = completeQuest(localFresh, AWAKENING_QUEST_ID, {
    note: 'I want to ship Gatebound',
    decision: 'accepted',
    reviewSource: 'local_rule',
  });

  assert.equal(getCloudStateSyncAction(localFresh, null), 'adopt_local');
  assert.equal(getCloudStateSyncAction(createEmptyState(), cloudFresh), 'restore');
  assert.equal(getCloudStateSyncAction(localFresh, cloudFresh), 'none');
  assert.equal(getCloudStateSyncAction(localFresh, cloudAwakened), 'prompt');
  assert.equal(getCloudStateSyncAction(cloudAwakened, localFresh), 'prompt');
});

test('cloud backup safety can block implicit cloud saves until explicit adoption', () => {
  const local = activeState();

  assert.equal(canImplicitlyBackupCloudState(local, 'allow'), true);
  assert.equal(canImplicitlyBackupCloudState(local, 'block_after_keep_local'), false);
  assert.equal(canImplicitlyBackupCloudState(createEmptyState(), 'allow'), false);
});

test('normalizeSavedState repairs stale cloud quest skill and memory shapes', () => {
  const state = activeState();
  const defaultReroll = state.skills.find((skill) => skill.key === 'REROLL');

  const restored = normalizeSavedState({
    ...state,
    quests: [
      {
        id: 'legacy-quest-1',
        title: 'Legacy quest',
        description: null,
        stat_key: 'INT',
        difficulty: 'normal',
        xp_reward: 9999,
        stake: -5,
        verification_requirements: ['Short proof note'],
        ai_reasoning: 'Legacy reason',
      } as never,
    ],
    skills: [
      {
        key: 'REROLL',
        name: 'Old reroll',
        level: 3,
        unlocked: true,
        type: 'passive',
        mpCost: 999,
        cooldownHours: 999,
        cooldownUntil: Date.now() + 1000,
        desc: 'Old stale copy',
      } as never,
      {
        key: 'BROKEN_AI_SKILL',
        name: 'Broken AI Skill',
      } as never,
    ],
    aiMemory: {
      completedHours: null,
      preferredProofTypes: null,
      motivatingTone: 'invalid',
      strongestStat: 'BAD',
    } as never,
  });

  assert.equal(restored.quests.length, 1);
  assert.equal(restored.quests[0].status, 'pending');
  assert.equal(restored.quests[0].statKey, 'INT');
  assert.equal(restored.quests[0].proofDecision, 'not_submitted');
  assert.equal(restored.quests[0].xpReward, 140);
  assert.equal(restored.quests[0].stake, 1);
  assert.ok(Number.isFinite(restored.quests[0].dueAt));
  assert.deepEqual(restored.quests[0].proofPolicy, {
    mode: 'note',
    noteRequired: true,
    attachmentRequired: false,
    timerRequired: false,
    reviewMode: 'coach',
  });

  const reroll = restored.skills.find((skill) => skill.key === 'REROLL');
  assert.equal(reroll?.unlocked, true);
  assert.equal(reroll?.level, 3);
  assert.equal(reroll?.type, defaultReroll?.type);
  assert.equal(reroll?.mpCost, defaultReroll?.mpCost);
  assert.equal(reroll?.cooldownHours, defaultReroll?.cooldownHours);
  assert.equal(restored.skills.some((skill) => skill.key === 'BROKEN_AI_SKILL'), false);
  assert.ok(Array.isArray(restored.aiMemory.completedHours));
  assert.ok(Array.isArray(restored.aiMemory.preferredProofTypes));
});

test('stat impact copy explains quest skill title and memory effects', () => {
  const strength = getStatImpact('STR');
  const intellect = getStatImpact('INT');
  const vitality = getStatImpact('VIT');

  assert.ok(strength.quest.length > 0);
  assert.ok(strength.skill.includes('Overdrive'));
  assert.ok(strength.title.length > 0);
  assert.ok(strength.memory.length > 0);
  assert.ok(intellect.skill.includes('MP cost'));
  assert.ok(vitality.penalty.includes('penalty'));
});

test('system memory summary learns from completed proof without private text', () => {
  const state = activeState();
  const completed = completeWithProof(state, state.quests[0].id);
  const summary = getSystemMemorySummary(completed);

  assert.ok(summary.bestCompletionTime.length > 0);
  assert.ok(summary.strongestHabit.includes(state.quests[0].statKey));
  assert.ok(summary.preferredProof.length > 0);
});

test('system memory panel exposes simple remembered signals', () => {
  const state = activeState();
  const remembered = {
    ...state,
    aiMemory: {
      ...state.aiMemory,
      bestCompletionHour: 20,
      preferredQuestStats: ['INT' as const],
      repeatedFailures: ['VIT' as const],
      proofQualityTrend: 'steady' as const,
    },
    quests: state.quests.map((quest, index) =>
      index === 0 ? { ...quest, proofNote: 'private note should stay hidden' } : quest,
    ),
  };
  const items = getSystemMemoryPanelItems(remembered);

  assert.deepEqual(items.map((item) => item.label), ['BEST WINDOW', 'STRONG SIGNAL', 'WATCHED RISK', 'PROOF PATTERN']);
  assert.ok(items.some((item) => item.value.includes('8PM')));
  assert.ok(JSON.stringify(items).includes('private note') === false);
});

test('memory learns compact quest preferences and failure patterns without proof text', () => {
  const base = withQuestCopies(activeState(), 2);
  const state = {
    ...base,
    quests: base.quests.map((quest, index) =>
      index === 1
        ? {
            ...quest,
            verify: 'Submit photo proof and a timer record.',
            proofNote: 'private note should never enter memory',
          }
        : quest,
    ),
  };
  const completed = completeWithProof(state, state.quests[1].id);
  const failed = failQuest(completed, completed.quests[0].id);
  const memoryJson = JSON.stringify(failed.aiMemory).toLowerCase();

  assert.deepEqual(failed.aiMemory.preferredProofTypes.slice(0, 2), ['photo', 'timer']);
  assert.equal(failed.aiMemory.avoidedQuestStats[0], state.quests[0].statKey);
  assert.ok(failed.aiMemory.failureReasons.includes('proof_rejected'));
  assert.equal(failed.aiMemory.motivatingTone, 'recovery');
  assert.equal(memoryJson.includes('private note'), false);
});

test('locked rewards expose simple mystery clues', () => {
  const state = activeState();

  assert.equal(getTitleUnlockClue(state, 'THE_PERSISTENT'), '7 daily clear(s) left');
  assert.equal(getSkillUnlockClue(state, 'REROLL'), 'Need 1 skill point.');
});

test('share cards hide private proof and goal text by default', () => {
  const state = activeState();
  const card = buildShareCardData(state, 'awakening');
  const serialized = JSON.stringify(card).toLowerCase();

  assert.equal(serialized.includes('ship ai quests'), false);
  assert.equal(serialized.includes('show proof'), false);
  assert.ok(serialized.includes('private proof hidden'));
});

test('boss clear share card uses public System wording and custom headline', () => {
  const state = activeState();
  const card = buildShareCardData(state, 'boss_clear', {
    headline: 'The System accepted the boss clear',
  });

  assert.equal(card.kind, 'boss_clear');
  assert.equal(card.label, 'BOSS GATE CLEARED');
  assert.equal(card.accent, 'violet');
  assert.equal(card.headline, 'The System accepted the boss clear');
  assert.ok(/boss|streak/.test(card.statLine.toLowerCase()));
  assert.ok(getShareCardReason('boss_clear').toLowerCase().includes('proof'));
  assert.ok(getShareCardReason('boss_clear').toLowerCase().includes('goals'));
  assert.ok(getShareCardReason('boss_clear').toLowerCase().includes('private'));
});

test('boss clear share card omits private proof text and profile goals', () => {
  const state = {
    ...activeState(),
    quests: activeState().quests.map((quest, index) =>
      index === 0
        ? {
            ...quest,
            proofNote: 'private boss proof screenshot and journal text',
            verify: 'Upload private boss proof screenshot',
          }
        : quest,
    ),
  };
  const card = buildShareCardData(state, 'boss_clear');
  const serialized = JSON.stringify(card).toLowerCase();

  assert.equal(card.headline.length > 0, true);
  assert.equal(serialized.includes('private boss proof screenshot'), false);
  assert.equal(serialized.includes('journal text'), false);
  assert.equal(serialized.includes('ship ai quests'), false);
  assert.equal(serialized.includes('show proof'), false);
});

test('proof visual state mapping covers accepted, weak, rejected, and missing proof', () => {
  const strong = proofStatusMeta({ decision: 'accepted', quality: 'accepted_strong' });
  const weak = proofStatusMeta({ decision: 'accepted', quality: 'accepted_weak' });
  const rejected = proofStatusMeta({ decision: 'rejected', quality: 'rejected' });
  const missing = proofStatusMeta({ decision: 'not_submitted' });

  assert.equal(strong.label, '[ STRONG PROOF ]');
  assert.equal(strong.tone, 'success');
  assert.equal(strong.iconStatus, 'satisfied');
  assert.equal(weak.label, '[ ACCEPTED / WEAK ]');
  assert.equal(weak.tone, 'warning');
  assert.equal(rejected.tone, 'danger');
  assert.equal(rejected.iconStatus, 'failed');
  assert.equal(missing.tone, 'muted');
  assert.equal(missing.iconStatus, 'optional');
});

test('level 3 grants a skill point as well as stat points', () => {
  const state = activeState();
  const leveled = completeWithProof(
    {
      ...state,
      xp: 660,
      level: 2,
      quests: [{ ...state.quests[0], xpReward: 70, status: 'pending' }],
    },
    state.quests[0].id,
  );

  assert.equal(leveled.level, 3);
  assert.equal(leveled.unallocatedStatPoints, 3);
  assert.equal(leveled.unallocatedSkillPoints, 1);
  assert.equal(leveled.pendingAllocation?.skillPoints, 1);
});

test('AI reward profile remains flavor and cannot spend level-up points', () => {
  const state = activeState();
  const leveled = completeWithProof(
    {
      ...state,
      xp: 660,
      level: 2,
      quests: [{
        ...state.quests[0],
        statKey: 'SNS',
        xpReward: 70,
        status: 'pending',
        rewardProfile: {
          statAllocation: { SNS: 2, STR: 1 },
          skillFocus: 'TIME_EXTEND',
          titleSignal: 'Proof Splitter',
          rewardStyle: 'proof_control',
          reason: 'The quest required proof control and a clear next step.',
        },
      }],
    },
    state.quests[0].id,
  );

  assert.equal(leveled.level, 3);
  assert.equal(leveled.pendingAllocation?.statPoints, 3);
  assert.equal(leveled.pendingAllocation?.skillPoints, 1);
  assert.equal(leveled.unallocatedStatPoints, 3);
  assert.equal(leveled.unallocatedSkillPoints, 1);
  assert.equal(leveled.stats.find((stat) => stat.key === 'SNS')?.value, state.stats.find((stat) => stat.key === 'SNS')?.value);
  assert.equal(leveled.stats.find((stat) => stat.key === 'STR')?.value, state.stats.find((stat) => stat.key === 'STR')?.value);
  assert.equal(leveled.skills.find((skill) => skill.key === 'TIME_EXTEND')?.unlocked, false);
  assert.equal(leveled.quests[0].rewardProfile?.titleSignal, 'Proof Splitter');
  assert.equal(leveled.logs.some((log) => log.text.includes('SYSTEM LEVEL-UP ASSIGNMENT')), false);
  assert.equal(leveled.logs.some((log) => log.text.includes('Choose points')), true);
});

test('invalid AI reward contract falls back to manual allocation', () => {
  const state = activeState();
  const leveled = completeWithProof(
    {
      ...state,
      xp: 660,
      level: 2,
      quests: [{
        ...state.quests[0],
        statKey: 'INT',
        xpReward: 70,
        status: 'pending',
        rewardProfile: {
          statAllocation: { INT: 3, SNS: 3 },
          skillFocus: 'UNKNOWN_SKILL',
          titleSignal: 'Too Much',
          rewardStyle: 'invalid',
          reason: 'This tries to spend more than the earned points.',
        },
      }],
    },
    state.quests[0].id,
  );

  assert.equal(leveled.level, 3);
  assert.equal(leveled.pendingAllocation?.statPoints, 3);
  assert.equal(leveled.pendingAllocation?.skillPoints, 1);
  assert.equal(leveled.unallocatedStatPoints, 3);
  assert.equal(leveled.unallocatedSkillPoints, 1);
});

test('allocateLevelUp spends points and prevents overspending', () => {
  const state = {
    ...activeState(),
    unallocatedStatPoints: 3,
    unallocatedSkillPoints: 1,
    pendingAllocation: {
      id: 'alloc-1',
      level: 2,
      statPoints: 3,
      skillPoints: 1,
      completed: false,
    },
  };

  const allocated = allocateLevelUp(state, {
    stats: { STR: 1, INT: 2 },
    skillKey: 'REROLL',
  });

  assert.equal(allocated.unallocatedStatPoints, 0);
  assert.equal(allocated.unallocatedSkillPoints, 0);
  assert.equal(allocated.pendingAllocation, null);
  assert.equal(allocated.stats.find((stat) => stat.key === 'STR')?.value, 4);
  assert.equal(allocated.stats.find((stat) => stat.key === 'INT')?.value, 6);
  assert.equal(allocated.skills.find((skill) => skill.key === 'REROLL')?.unlocked, true);

  assert.throws(() =>
    allocateLevelUp(state, {
      stats: { STR: 4 },
    }),
  );
});

test('allocateLevelUp can spend 2 pending skill points on two different skills in one confirm', () => {
  const state = {
    ...activeState(),
    unallocatedStatPoints: 0,
    unallocatedSkillPoints: 2,
    pendingAllocation: {
      id: 'alloc-2-skills',
      level: 4,
      statPoints: 0,
      skillPoints: 2,
      completed: false,
    },
  };

  const allocated = allocateLevelUp(state, {
    stats: {},
    skillKeys: ['REROLL', 'SHIELD'],
  });

  assert.equal(allocated.unallocatedSkillPoints, 0);
  assert.equal(allocated.pendingAllocation, null);
  assert.equal(allocated.skills.find((skill) => skill.key === 'REROLL')?.unlocked, true);
  assert.equal(allocated.skills.find((skill) => skill.key === 'SHIELD')?.unlocked, true);
});

test('allocateLevelUp rejects too few selected skills when pending requires 2', () => {
  const state = {
    ...activeState(),
    unallocatedStatPoints: 0,
    unallocatedSkillPoints: 2,
    pendingAllocation: {
      id: 'alloc-too-few-skills',
      level: 4,
      statPoints: 0,
      skillPoints: 2,
      completed: false,
    },
  };

  assert.throws(() =>
    allocateLevelUp(state, {
      stats: {},
      skillKeys: ['REROLL'],
    }),
  );
});

test('allocateLevelUp rejects duplicate skill keys in one allocation', () => {
  const state = {
    ...activeState(),
    unallocatedStatPoints: 0,
    unallocatedSkillPoints: 2,
    pendingAllocation: {
      id: 'alloc-duplicate-skills',
      level: 4,
      statPoints: 0,
      skillPoints: 2,
      completed: false,
    },
  };

  assert.throws(() =>
    allocateLevelUp(state, {
      stats: {},
      skillKeys: ['REROLL', 'REROLL'],
    }),
  );
});

test('allocateLevelUp rejects unknown selected skill keys before spending points', () => {
  const state = {
    ...activeState(),
    unallocatedStatPoints: 0,
    unallocatedSkillPoints: 1,
    pendingAllocation: {
      id: 'alloc-unknown-skill',
      level: 3,
      statPoints: 0,
      skillPoints: 1,
      completed: false,
    },
  };

  assert.throws(() =>
    allocateLevelUp(state, {
      stats: {},
      skillKeys: ['UNKNOWN_SKILL'],
    }),
  );
});

test('allocateLevelUp rejects unknown stat keys before spending points', () => {
  const state = {
    ...activeState(),
    unallocatedStatPoints: 3,
    pendingAllocation: {
      id: 'alloc-unknown-stat',
      level: 2,
      statPoints: 3,
      skillPoints: 0,
      completed: false,
    },
  };

  assert.throws(() =>
    allocateLevelUp(state, {
      stats: { STR: 2, UNKNOWN: 1 } as any,
    }),
  );
});

test('level-up skill choices exclude maxed system reward skills', () => {
  const base = activeState();
  const rewardSkill = {
    ...base.skills[0],
    key: 'SYS_SKILL_STAT_ECHO',
    name: 'STAT ECHO',
    unlocked: true,
    level: 1,
    maxLevel: 1,
    type: 'passive' as const,
    mpCost: 0,
    cd: 'PASSIVE',
    cooldownHours: 0,
    unlockRequirement: 'System reward drop.',
  };
  const state = {
    ...base,
    skills: [...base.skills, rewardSkill],
  };

  assert.equal(canAllocateSkillPoint(rewardSkill), false);
  assert.equal(state.skills.filter(canAllocateSkillPoint).some((skill) => skill.key === rewardSkill.key), false);
});

test('allocateLevelUp rejects maxed selected skills before spending points', () => {
  const state = {
    ...activeState(),
    unallocatedStatPoints: 0,
    unallocatedSkillPoints: 1,
    pendingAllocation: {
      id: 'alloc-maxed-skill',
      level: 3,
      statPoints: 0,
      skillPoints: 1,
      completed: false,
    },
    skills: activeState().skills.map((skill) =>
      skill.key === 'BREAKDOWN'
        ? { ...skill, unlocked: true, level: skill.maxLevel }
        : skill,
    ),
  };

  assert.throws(() =>
    allocateLevelUp(state, {
      stats: {},
      skillKeys: ['BREAKDOWN'],
    }),
  );
});

test('useSkill applies gameplay effects and cooldowns', () => {
  const state = {
    ...activeState(),
    mp: 80,
    skills: activeState().skills.map((skill) =>
      skill.key === 'OVERDRIVE' ? { ...skill, unlocked: true, level: 1 } : skill,
    ),
  };

  const used = useSkill(state, 'OVERDRIVE');

  assert.equal(used.mp, 60);
  assert.equal(used.activeEffects.overdriveCharges, 1);
  assert.ok(used.skills.find((skill) => skill.key === 'OVERDRIVE')?.cooldownUntil);
  assert.throws(() => useSkill(used, 'OVERDRIVE'));
});

test('quest completion spends Stamina while MP remains skill currency', () => {
  const state = {
    ...activeState(),
    mp: 0,
    stamina: 40,
  };
  const cost = getCompletionStaminaCost(state, 6, state.quests[0]);
  const completed = completeWithProof(state, state.quests[0].id);

  assert.equal(completed.mp, state.mp);
  assert.equal(completed.stamina, state.stamina - cost);
  assert.ok(completed.hp >= state.hp);
});

test('quest completion is blocked when daily Stamina capacity is too low', () => {
  const base = {
    ...activeState(),
    mp: 100,
  };
  const state = {
    ...base,
    stamina: getCompletionStaminaCost(base, 6, base.quests[0]) - 1,
  };

  assert.throws(() => completeWithProof(state, state.quests[0].id));
  assert.equal(state.quests[0].status, 'pending');
  assert.equal(state.xp, activeState().xp);
  assert.equal(state.mp, 100);
});

test('runDailyReset fails unfinished quests and applies in-app consequences', () => {
  const timestamp = new Date('2026-05-15T21:00:00.000Z').getTime();
  const base = activeState();
  const state = {
    ...base,
    xp: 500,
    level: 3,
    dailyStreak: 4,
    proofStreak: 2,
    quests: base.quests.map((quest) => ({ ...quest, dueAt: timestamp - 1 })),
  };
  const reset = runDailyReset(state, timestamp);

  assert.equal(reset.quests.every((quest) => quest.status === 'failed'), true);
  assert.equal(reset.dailyStreak, 0);
  assert.equal(reset.proofStreak, 0);
  assert.ok(reset.xp <= state.xp);
  assert.equal(reset.recoveryPlan?.reason, 'daily_reset');
  assert.equal(reset.recoveryPlan?.failedQuestIds.length, state.quests.length);
  assert.equal(reset.recoveryPlan?.completedQuestIds.length, 0);
  assert.ok(reset.logs.some((log) => log.text.includes('DAILY RESET')));
});

test('runDailyReset leaves pending future quests active', () => {
  const timestamp = new Date('2026-05-15T21:00:00.000Z').getTime();
  const base = activeState();
  const state = {
    ...base,
    quests: [
      { ...base.quests[0], id: 'past-due', dueAt: timestamp - 1 },
      { ...base.quests[0], id: 'future-due', dueAt: timestamp + 60 * 60 * 1000 },
    ],
  };

  const reset = runDailyReset(state, timestamp);

  assert.equal(reset.quests.find((quest) => quest.id === 'past-due')?.status, 'failed');
  assert.equal(reset.quests.find((quest) => quest.id === 'future-due')?.status, 'pending');
  assert.equal(reset.lastPenalty?.questCount, 1);
});

test('runDailyReset uses shield charges on only the first failed quests', () => {
  const timestamp = new Date('2026-05-15T21:00:00.000Z').getTime();
  const base = withQuestCopies(activeState(), 2);
  const state = {
    ...base,
    xp: 500,
    activeEffects: {
      ...base.activeEffects,
      shieldCharges: 1,
    },
    quests: base.quests.map((quest) => ({ ...quest, dueAt: timestamp - 1 })),
  };
  const reset = runDailyReset(state, timestamp);

  assert.equal(reset.activeEffects.shieldCharges, 0);
  assert.ok(reset.lastPenalty?.xpLost);
  assert.ok((reset.lastPenalty?.statLosses.length ?? 0) > 0);
});

test('shielded daily reset blocks HP and Stamina penalties for shielded quests', () => {
  const timestamp = new Date('2026-05-15T21:00:00.000Z').getTime();
  const base = activeState();
  const state = {
    ...base,
    hp: 80,
    stamina: 70,
    activeEffects: {
      ...base.activeEffects,
      shieldCharges: 1,
    },
    quests: [{ ...base.quests[0], dueAt: timestamp - 1 }],
  };
  const reset = runDailyReset(state, timestamp);

  assert.equal(reset.hp, state.hp);
  assert.equal(reset.stamina, state.stamina);
  assert.equal(reset.lastPenalty?.xpLost, 0);
});

test('runDailyReset resets boss streak when an unfinished boss quest fails', () => {
  const timestamp = new Date('2026-05-15T21:00:00.000Z').getTime();
  const base = activeState();
  const state = {
    ...base,
    bossStreak: 3,
    quests: [
      {
        ...base.quests[0],
        difficulty: 'boss' as const,
        xpReward: 360,
        stake: 5,
        dueAt: timestamp - 1,
      },
    ],
  };
  const reset = runDailyReset(state, timestamp);

  assert.equal(reset.bossStreak, 0);
  assert.equal(reset.logs.some((log) => log.text.startsWith('BOSS GATE FAILED:')), true);
});

test('completeQuest does not grant daily clear when another quest already failed', () => {
  const base = activeState();
  const state = {
    ...base,
    dailyStreak: 2,
    completedCycles: 3,
    quests: [
      { ...base.quests[0], id: 'failed-quest', status: 'failed' as const },
      { ...base.quests[0], id: 'last-pending', status: 'pending' as const },
    ],
  };

  const completed = completeWithProof(state, 'last-pending');

  assert.equal(completed.dailyStreak, 2);
  assert.equal(completed.completedCycles, 3);
});

test('failQuest consumes shield before applying penalty', () => {
  const state = {
    ...activeState(),
    xp: 400,
    activeEffects: {
      ...activeState().activeEffects,
      shieldCharges: 1,
    },
  };

  const failed = failQuest(state, state.quests[0].id);

  assert.equal(failed.activeEffects.shieldCharges, 0);
  assert.equal(failed.xp, 400);
  assert.equal(failed.quests[0].status, 'failed');
  assert.equal(failed.recoveryPlan?.reason, 'quest_failed');
  assert.deepEqual(failed.recoveryPlan?.failedQuestIds, [state.quests[0].id]);
  assert.equal(failed.recoveryPlan?.requiredCompletions, 1);
});

test('accepted proof clears active recovery plan without changing reward rules', () => {
  const base = activeState();
  const failed = failQuest({
    ...base,
    quests: [
      { ...base.quests[0], id: 'missed-proof', stake: 2 },
      { ...base.quests[0], id: 'recovery-proof', status: 'pending' as const },
    ],
  }, 'missed-proof');

  const completed = completeWithProof(failed, 'recovery-proof');

  assert.ok(failed.recoveryPlan);
  assert.equal(completed.recoveryPlan, null);
  assert.ok(completed.xp > failed.xp);
  assert.ok(completed.logs.some((log) => log.text.includes('RECOVERY LOOP CLEARED')));
});

test('shielded failQuest resets boss streak for failed boss quests', () => {
  const base = activeState();
  const state = {
    ...base,
    bossStreak: 2,
    activeEffects: {
      ...base.activeEffects,
      shieldCharges: 1,
    },
    quests: [
      {
        ...base.quests[0],
        id: 'shielded-boss',
        difficulty: 'boss' as const,
        xpReward: 360,
        stake: 5,
      },
    ],
  };

  const failed = failQuest(state, 'shielded-boss');

  assert.equal(failed.bossStreak, 0);
});

test('quest XP penalties clear pending allocation when level drops below it', () => {
  const base = activeState();
  const state = {
    ...base,
    xp: 305,
    level: 2,
    unallocatedStatPoints: 3,
    unallocatedSkillPoints: 1,
    pendingAllocation: {
      id: 'alloc-level-2',
      level: 2,
      statPoints: 3,
      skillPoints: 1,
      completed: false,
    },
    quests: [
      {
        ...base.quests[0],
        id: 'level-drop-boss',
        difficulty: 'boss' as const,
        xpReward: 360,
        stake: 5,
      },
    ],
  };

  const failed = failQuest(state, 'level-drop-boss');

  assert.equal(failed.level, 1);
  assert.equal(failed.pendingAllocation, null);
  assert.equal(failed.unallocatedStatPoints, 0);
  assert.equal(failed.unallocatedSkillPoints, 0);
});

test('SkillKey exports concrete gameplay keys', () => {
  const reroll: SkillKey = 'REROLL';
  assert.equal(reroll, 'REROLL');
});

test('createEmptyState contains beta progression defaults', () => {
  const state = createEmptyState();
  assert.equal(state.unallocatedStatPoints, 0);
  assert.equal(state.unallocatedSkillPoints, 0);
  assert.equal(state.skills.length >= 5, true);
  assert.equal(state.dailyResetHour, 4);
  assert.equal(Array.isArray(state.aiMemory.completedHours), true);
});

test('starter profile opens with one awakening trial instead of generic daily quests', () => {
  const profile = createStarterProfile();
  const state = createAwakeningState(profile);

  assert.equal(profile.name, 'Unawakened Candidate');
  assert.equal(profile.focus, 'first gate undeclared');
  assert.equal(profile.goals.length, 0);
  assert.equal(state.scanComplete, true);
  assert.equal(state.questCycle, 0);
  assert.equal(state.quests.length, 1);
  assert.equal(state.quests[0].id, AWAKENING_QUEST_ID);
  assert.deepEqual(state.quests[0].proofPolicy, {
    mode: 'declaration',
    noteRequired: true,
    attachmentRequired: false,
    timerRequired: false,
    reviewMode: 'auto_accept',
  });
  assert.equal(getAwakeningPhase(state), 'awakening');
  assert.deepEqual(getUnlockedTabs(state), ['Quests', 'Settings']);
  assert.ok(state.systemProtocol.hiddenTrial.includes('Declare your first gate'));
});

test('completing the awakening trial declares the first gate and unlocks candidate UI', () => {
  const state = createAwakeningState(createStarterProfile());
  const policy = state.quests[0].proofPolicy;
  const form = buildProofFormModel(policy, { note: 'I want to build Gatebound daily' });
  const localReview = reviewProofLocally(policy, { note: 'I want to build Gatebound daily' });
  const awakened = completeQuest(state, AWAKENING_QUEST_ID, {
    note: 'I want to build Gatebound daily',
    decision: localReview.decision,
    quality: localReview.quality,
    reviewSource: 'local_rule',
  });

  assert.equal(form.canSubmit, true);
  assert.equal(form.showTimer, false);
  assert.equal(form.showAttachments, false);
  assert.equal(form.primaryActionLabel, 'DECLARE MY GATE');
  assert.equal(awakened.profile?.focus, 'build Gatebound daily');
  assert.equal(awakened.profile?.name, 'Awakened Candidate');
  assert.equal(awakened.profile?.goals[0], 'build Gatebound daily');
  assert.ok(awakened.systemProtocol.currentArc.includes('Build Gatebound Daily'));
  assert.equal(awakened.quests[0].status, 'complete');
  assert.equal(getAwakeningPhase(awakened), 'candidate');
  assert.deepEqual(getUnlockedTabs(awakened), ['Status', 'Quests', 'Chat', 'Log', 'Settings']);
});

test('awakening proof exposes only the declaration interaction', () => {
  const state = createAwakeningState(createStarterProfile());
  const form = buildProofFormModel(state.quests[0].proofPolicy, { note: '' });

  assert.equal(form.showNote, true);
  assert.equal(form.showTimer, false);
  assert.equal(form.showManualTimer, false);
  assert.equal(form.showRecordedTimer, false);
  assert.equal(form.showAttachments, false);
  assert.equal(form.canAddOptionalAttachment, false);
  assert.equal(form.primaryActionLabel, 'DECLARE MY GATE');
  assert.equal(form.canSubmit, false);
});

test('awakening quest modal opens directly to declaration without a generic proof header', () => {
  assert.deepEqual(getAwakeningQuestModalPresentation(AWAKENING_QUEST_ID), {
    isAwakening: true,
    openProofInitially: true,
    showProofHeader: false,
  });
  assert.deepEqual(getAwakeningQuestModalPresentation('ordinary-quest'), {
    isAwakening: false,
    openProofInitially: false,
    showProofHeader: true,
  });
});

test('awakening completion is applied exactly once', () => {
  const state = createAwakeningState(createStarterProfile());
  const proof = {
    note: 'I want to build Gatebound daily',
    decision: 'accepted' as const,
    quality: 'accepted_strong' as const,
    reviewSource: 'local_rule' as const,
  };
  const once = completeQuest(state, AWAKENING_QUEST_ID, proof);
  const twice = completeQuest(once, AWAKENING_QUEST_ID, proof);

  assert.equal(twice.xp, once.xp);
  assert.equal(twice.proofStreak, once.proofStreak);
  assert.equal(twice.profile?.focus, once.profile?.focus);
  assert.equal(twice.quests[0].proofNote, once.quests[0].proofNote);
});

test('awakening proof creates the first gate without overwriting an existing profile focus', () => {
  const state = createAwakeningState({
    ...createStarterProfile('boundless improvement'),
    name: 'Dara',
    focus: 'boundless improvement',
  });
  const awakened = completeQuest(state, AWAKENING_QUEST_ID, {
    note: 'I want to ship Gatebound every day',
    decision: 'accepted',
    reviewSource: 'local_rule',
  });

  assert.equal(awakened.profile?.focus, 'boundless improvement');
  assert.equal(awakened.profile?.goals[0], 'ship Gatebound every day');
  assert.ok(awakened.systemProtocol.currentArc.includes('Ship Gatebound Every Day'));
});

test('starter profile condenses pasted scan material into a short focus', () => {
  const profile = createStarterProfile('I have a master of education leadership. I work in education for over 10 years.');

  assert.equal(profile.focus, 'master of education leadership');
});

test('profile goals stay distinct from the current focus', () => {
  const profile = normalizeProfile({
    focus: 'Post on Tiktok consistently.',
    goals: [
      'Post on Tiktok consistently.',
      'Learn JavaScript',
      'Becoming fit',
      'learn javascript',
    ],
  });

  assert.deepEqual(profile.goals, ['Learn JavaScript', 'Becoming fit']);
});

test('generated system status refreshes when profile focus changes', () => {
  const state = initializeProfile({
    name: 'Dara',
    focus: 'Post on Tiktok consistently.',
    goals: ['Learn JavaScript'],
    systemPersona: 'TACTICIAN',
    baseline: 'beginner',
    pressureLevel: 'standard',
    dailyMinutes: 1440,
    proofStyle: 'mixed',
  });
  const nextProfile = normalizeProfile({
    ...state.profile!,
    focus: 'Keep on improving',
    goals: ['Learn JavaScript', 'Build a game', 'Becoming fit'],
  });
  const expectedProtocol = createSystemProtocol(nextProfile, state.stats);
  const refreshed = normalizeSystemProtocol(state.systemProtocol, nextProfile, state.stats);

  assert.equal(refreshed.currentArc, expectedProtocol.currentArc);
  assert.equal(refreshed.hiddenTrial, expectedProtocol.hiddenTrial);
});

test('profile scan applies baseline stats and system persona', () => {
  const state = initializeProfile({
    name: 'Dara',
    focus: 'build The System',
    goals: ['ship AI quests'],
    systemPersona: 'MONARCH',
    baseline: 'beginner',
    pressureLevel: 'hard',
    dailyMinutes: 45,
    proofStyle: 'photo',
  });

  assert.equal(state.profile?.systemPersona, 'MONARCH');
  assert.equal(state.stats.find((stat) => stat.key === 'INT')?.value, 1);
  assert.equal(state.stats.find((stat) => stat.key === 'VIT')?.value, 1);
});

test('stat bands explain the 0 to 100 scale', () => {
  assert.equal(getStatBand(12).label, 'Novice');
  assert.equal(getStatBand(42).label, 'Adept');
  assert.equal(getStatBand(82).label, 'Master');
});

test('stats change skill cost and cooldowns', () => {
  const state = {
    ...activeState(),
    mp: 100,
    stats: activeState().stats.map((stat) =>
      stat.key === 'AGI' ? { ...stat, value: 40 } : stat.key === 'INT' ? { ...stat, value: 45 } : stat,
    ),
    skills: activeState().skills.map((skill) =>
      skill.key === 'REROLL' ? { ...skill, unlocked: true, level: 1 } : skill,
    ),
  };

  const used = useSkill(state, 'REROLL', state.quests[0].id, 1000);
  const summary = getSkillEffectSummary(state, 'REROLL');

  assert.equal(used.mp, 89);
  assert.equal(used.skills.find((skill) => skill.key === 'REROLL')?.cooldownUntil, 1000 + 9 * 60 * 60 * 1000);
  assert.ok(summary.includes('INT lowers MP cost'));
});

test('stats directly change completion cost, recovery, XP, and CHA quest restore', () => {
  const base = activeState();
  const now = new Date('2026-05-17T20:00:00+07:00').getTime();
  const state = {
    ...base,
    hp: 80,
    mp: 40,
    stamina: 20,
    maxStamina: 80,
    lastTickAt: now - 2 * 60 * 60 * 1000,
    stats: base.stats.map((stat) =>
      stat.key === 'AGI' ? { ...stat, value: 40 }
        : stat.key === 'STR' ? { ...stat, value: 40 }
        : stat.key === 'VIT' ? { ...stat, value: 50 }
        : stat.key === 'SNS' ? { ...stat, value: 40 }
        : stat.key === 'CHA' ? { ...stat, value: 45 }
        : stat,
    ),
    quests: [
      {
        ...base.quests[0],
        statKey: 'CHA' as const,
        difficulty: 'normal' as const,
        xpReward: 100,
      },
    ],
  };
  const cost = getCompletionStaminaCost(state, 6, state.quests[0]);
  const restore = getQuestCompletionRestore(state, state.quests[0]);
  const recoveredStamina = getRecoveredStamina(state, now);
  const completed = completeWithProof(state, state.quests[0].id, { quality: 'accepted_strong' });

  assert.equal(cost, 3);
  assert.equal(restore, 3);
  assert.equal(recoveredStamina, 48);
  assert.equal(completed.mp, 43);
  assert.equal(completed.hp, 86);
  assert.equal(completed.stamina, 20);
  assert.ok(completed.xp > 100);
});

test('titles classes and passive skills modify skill runtime deterministically', () => {
  const base = activeState();
  const state = {
    ...base,
    mp: 100,
    stats: base.stats.map((stat) =>
      stat.key === 'AGI' ? { ...stat, value: 40 } : stat.key === 'INT' ? { ...stat, value: 45 } : stat,
    ),
    titles: [
      ...base.titles,
      {
        key: 'SYS_CLASS_STRATEGIST',
        name: 'STRATEGIST',
        icon: 'map',
        unlocked: true,
        desc: 'Class path.',
        effect: 'Class passive.',
        effectType: 'identity' as const,
        origin: 'system' as const,
      },
      {
        key: 'SYS_TITLE_PLANNING_PATH',
        name: 'PLAN KEEPER',
        icon: 'map',
        unlocked: true,
        desc: 'Planning title.',
        effect: 'Planning passive.',
        effectType: 'identity' as const,
        origin: 'system' as const,
      },
      {
        key: 'SYS_TITLE_MOMENTUM_PATH',
        name: 'QUICK START',
        icon: 'zap',
        unlocked: true,
        desc: 'Momentum title.',
        effect: 'Momentum passive.',
        effectType: 'identity' as const,
        origin: 'system' as const,
      },
    ],
    skills: [
      ...base.skills.map((skill) =>
        skill.key === 'REROLL' ? { ...skill, unlocked: true, level: 1, cooldownUntil: null } : skill,
      ),
      {
        key: 'SYS_SKILL_TACTICAL_MIND',
        name: 'PLAN READ',
        icon: 'clipboard-list',
        level: 1,
        maxLevel: 1,
        unlocked: true,
        type: 'passive' as const,
        mpCost: 0,
        cd: 'PASSIVE',
        cooldownHours: 0,
        cooldownUntil: null,
        unlockRequirement: 'System reward drop.',
        desc: 'Passive.',
        origin: 'system' as const,
      },
      {
        key: 'SYS_SKILL_MOMENTUM_STEP',
        name: 'FAST START',
        icon: 'zap',
        level: 1,
        maxLevel: 1,
        unlocked: true,
        type: 'passive' as const,
        mpCost: 0,
        cd: 'PASSIVE',
        cooldownHours: 0,
        cooldownUntil: null,
        unlockRequirement: 'System reward drop.',
        desc: 'Passive.',
        origin: 'system' as const,
      },
    ],
  };
  const used = useSkill(state, 'REROLL', state.quests[0].id, 1000);
  const modifiers = getMechanicModifiers(state);

  assert.equal(modifiers.mpCostDiscount, 5);
  assert.equal(modifiers.cooldownReductionHours, 2);
  assert.equal(used.mp, 94);
  assert.equal(used.skills.find((skill) => skill.key === 'REROLL')?.cooldownUntil, 1000 + 7 * 60 * 60 * 1000);
});

test('system context carries persona and user operating profile', () => {
  const state = activeState();
  const context = buildSystemContext(state);

  assert.equal(context.persona.name, 'Tactician');
  assert.equal(context.profile.pressureLevel, 'standard');
  assert.equal(context.statScale, '0-100');
  assert.equal(context.protocol.playerClass.length > 0, true);
});

test('compact AI payload carries global protocol without raw history', () => {
  const state = {
    ...activeState(),
    logs: Array.from({ length: 20 }).map((_, index) => ({
      id: `log-${index}`,
      type: 'SYS' as const,
      text: `Long historical log entry ${index} that should not be sent raw to the AI provider.`,
      timestamp: 1000 + index,
    })),
  };
  const payload = buildCompactAiPayload(state, 'chat', {
    type: 'user_message',
    summary: 'Asked what to do next.',
  });
  const encoded = JSON.stringify(payload);

  assert.equal(payload.task, 'chat');
  assert.equal(payload.persona.key, state.profile?.systemPersona);
  assert.equal(payload.persona.name, 'Tactician');
  assert.equal(payload.system_protocol.version, 1);
  assert.equal(payload.snapshot.active_quests.length, state.quests.length);
  assert.equal(payload.snapshot.phone_capabilities.local_first, true);
  assert.ok(payload.snapshot.phone_capabilities.locked_later.includes('calendar'));
  assert.ok(payload.snapshot.phone_capabilities.locked_later.includes('health'));
  assert.equal(Object.prototype.hasOwnProperty.call(payload.snapshot, 'logs'), false);
  assert.ok(encoded.length <= payload.limits.totalMaxBytes);
  assert.ok(encoded.includes('Asked what to do next.'));
});

test('phone capability model separates current permissions from locked later access', () => {
  const model = getPhoneCapabilityModel();
  const aiContext = buildPhoneCapabilityAiContext();

  assert.equal(model.localFirst, true);
  assert.ok(model.current.some((capability) => capability.key === 'notification_timing' && capability.permission === 'notifications'));
  assert.ok(model.current.some((capability) => capability.key === 'photo_proof' && capability.permission === 'camera_or_media_library'));
  assert.ok(model.current.some((capability) => capability.key === 'haptics' && capability.status === 'active'));
  assert.ok(model.current.some((capability) => capability.key === 'local_first_privacy' && capability.status === 'active'));
  assert.ok(model.later.every((capability) => capability.status === 'locked_later'));
  assert.ok(aiContext.locked_later.includes('calendar'));
  assert.ok(aiContext.locked_later.includes('health'));
});

test('daily quest planning payload uses local memory and simple why context', () => {
  const base = activeState();
  const state = {
    ...base,
    proofStreak: 4,
    aiMemory: {
      ...base.aiMemory,
      bestCompletionHour: 21,
      repeatedFailures: ['VIT'],
      preferredQuestStats: ['INT' as const],
      proofQualityTrend: 'steady' as const,
      avoidedQuestStats: ['VIT' as const],
      preferredProofTypes: ['timer' as const, 'note' as const],
      motivatingTone: 'steady' as const,
      failureReasons: ['missed_reset' as const],
      blockers: ['energy tasks after work'],
      completedHours: [21, 21, 20],
    },
  };
  const payload = buildDailyQuestPlanningPayload(state) as {
    task: string;
    snapshot: {
      memory: {
        bestCompletionHour?: number;
        repeatedFailures: string[];
        preferredQuestStats: string[];
        avoidedQuestStats: string[];
        preferredProofTypes: string[];
        motivatingTone: string;
        failureReasons: string[];
        blockers: string[];
      };
    };
    event: { summary: string } | null;
  };

  assert.equal(payload.task, 'generate_quests');
  assert.equal(payload.snapshot.memory.bestCompletionHour, 21);
  assert.equal(payload.snapshot.memory.repeatedFailures[0], 'VIT');
  assert.equal(payload.snapshot.memory.preferredQuestStats[0], 'INT');
  assert.equal(payload.snapshot.memory.avoidedQuestStats[0], 'VIT');
  assert.equal(payload.snapshot.memory.preferredProofTypes[0], 'timer');
  assert.equal(payload.snapshot.memory.motivatingTone, 'steady');
  assert.equal(payload.snapshot.memory.failureReasons[0], 'missed_reset');
  assert.equal(payload.snapshot.memory.blockers[0], 'energy tasks after work');
  assert.ok(payload.event?.summary.includes('why'));
  assert.ok(payload.event?.summary.includes('ship AI quests'));
  assert.ok(payload.event?.summary.includes('train every day'));
  assert.ok(payload.event?.summary.includes('timer, note'));
  assert.ok(payload.event?.summary.includes('missed_reset'));
});

test('daily quest planning payload keeps explicit goals without forcing slot variety', () => {
  const base = activeState();
  const state = {
    ...base,
    profile: {
      ...base.profile!,
      focus: 'Post on Tiktok consistently.',
      goals: ['Post on Tiktok consistently.', 'Learn JavaScript', 'Becoming fit'],
    },
  };
  const payload = buildDailyQuestPlanningPayload(state) as unknown as {
    system_protocol: { questDoctrine: string[] };
    snapshot: {
      profile: {
        focus: string;
        goals: string[];
      };
      quest_mix: {
        focus: string;
        explicitGoals: string[];
        slots: string[];
        rule: string;
      };
    };
    event: { summary: string } | null;
  };

  assert.equal(payload.snapshot.profile.focus, 'Post on Tiktok consistently.');
  assert.deepEqual(payload.snapshot.profile.goals, ['Learn JavaScript', 'Becoming fit']);
  assert.equal(payload.snapshot.quest_mix.focus, 'Post on Tiktok consistently.');
  assert.deepEqual(payload.snapshot.quest_mix.explicitGoals, ['Learn JavaScript', 'Becoming fit']);
  assert.deepEqual(payload.snapshot.quest_mix.slots, ['main_gate']);
  assert.ok(payload.snapshot.quest_mix.rule.includes('exactly one ordinary Main Gate'));
  assert.ok(payload.event?.summary.includes('one Main Gate'));
  assert.ok(payload.event?.summary.includes('Learn JavaScript'));
  assert.ok(payload.event?.summary.includes('Becoming fit'));
});

test('daily quest planning payload describes one continuity-first Main Gate', () => {
  const base = activeState();
  const state = {
    ...base,
    profile: {
      ...base.profile!,
      focus: 'Ship Gatebound proof flow',
      goals: ['Finish the Android release', 'Write launch notes'],
      dailyMinutes: 35,
    },
    quests: [
      {
        ...base.quests[0],
        id: 'older-complete-path',
        title: 'Old proof flow polish',
        description: 'Remove friction from proof submission.',
        status: 'complete' as const,
        proofReviewedAt: 100,
      },
      {
        ...base.quests[0],
        id: 'newer-failed-path',
        title: 'Current Android release path',
        status: 'failed' as const,
        proofReviewedAt: 200,
      },
    ],
  };
  const payload = buildDailyQuestPlanningPayload(state) as unknown as {
    system_protocol: { questDoctrine: string[] };
    snapshot: {
      profile: { focus: string; goals: string[]; dailyMinutes: number };
      quest_mix: { slots: string[]; rule: string; priority: string[] };
      recent_quests: Array<{ title: string; status: string }>;
    };
    event: { summary: string } | null;
  };

  assert.equal(payload.snapshot.profile.dailyMinutes, 35);
  assert.equal(payload.system_protocol.questDoctrine.some((rule) => /side|body|weak-stat/i.test(rule)), false);
  assert.deepEqual(payload.snapshot.quest_mix.slots, ['main_gate']);
  assert.equal(payload.snapshot.quest_mix.rule.includes('side-goal'), false);
  assert.equal(payload.snapshot.quest_mix.rule.includes('weak-stat'), false);
  assert.deepEqual(payload.snapshot.quest_mix.priority, ['unfinished_or_recent_path', 'primary_focus', 'explicit_goal', 'recent_patterns', 'fallback']);
  assert.equal(payload.snapshot.recent_quests[0].title, 'Current Android release path');
  assert.ok(payload.event?.summary.includes('one Main Gate'));
});

test('ordinary AI schema and server normalizer enforce exactly one coherent quest', () => {
  const questsSchema = ordinaryQuestResponseSchema.properties.quests;
  const verificationSchema = questsSchema.items.properties.verification_requirements;
  const proofModeSchema = questsSchema.items.properties.proof_policy.properties.mode;

  assert.equal(questsSchema.minItems, 1);
  assert.equal(questsSchema.maxItems, 1);
  assert.equal(verificationSchema.minItems, 1);
  assert.equal(verificationSchema.maxItems, 1);
  assert.equal((proofModeSchema.enum as readonly string[]).includes('mixed'), false);

  const normalized = normalizeGeneratedOrdinaryQuests({
    quests: [
      {
        title: 'Review proof flow',
        description: 'Write down the three most annoying proof-flow steps.',
        verification_requirements: ['Upload a screenshot.', 'Add a note.', 'Run a timer.'],
        proof_policy: {
          mode: 'mixed',
          noteRequired: true,
          attachmentRequired: true,
          timerRequired: true,
          reviewMode: 'strict',
        },
      },
      {
        title: 'Filler quest',
        description: 'This second quest must be discarded.',
        verification_requirements: ['Done when filler is complete.'],
        proof_policy: { mode: 'self_check' },
      },
    ],
  });

  assert.equal(normalized.length, 1);
  assert.equal(normalized[0].title, 'Review proof flow');
  assert.deepEqual(normalized[0].proof_policy, {
    mode: 'note',
    noteRequired: true,
    attachmentRequired: false,
    timerRequired: false,
    reviewMode: 'coach',
  });
  assert.equal(normalized[0].verification_requirements.length, 1);
  assert.ok(normalized[0].verification_requirements[0].startsWith('Done when'));
  assert.equal(/screenshot|timer|required note/i.test(normalized[0].verification_requirements[0]), false);
});

test('ordinary normalizer never derives a completion criterion from proof directives', () => {
  const [normalized] = normalizeGeneratedOrdinaryQuests({
    quests: [{
      title: 'Finish the release checkpoint',
      description: 'Upload a screenshot after finishing the release checkpoint.',
      verification_requirements: ['Attach a photo and add a note.'],
      proof_policy: {
        mode: 'mixed',
        noteRequired: true,
        attachmentRequired: true,
        timerRequired: false,
        reviewMode: 'strict',
      },
    }],
  });

  assert.equal(normalized.verification_requirements[0], 'Done when finish the release checkpoint is complete.');
  assert.equal(/upload|attach|screenshot|photo|note/i.test(normalized.verification_requirements[0]), false);
});

test('remote and client boundaries keep only the first newly generated Main Gate', () => {
  const generated = [
    { id: 'main-gate' },
    { id: 'old-edge-filler-1' },
    { id: 'old-edge-filler-2' },
  ];

  assert.deepEqual(takeGeneratedMainGate(generated), [{ id: 'main-gate' }]);
});

test('Edge payload recency handles snake-case and legacy quest timestamps', () => {
  const sorted = sortQuestRecordsByRecency([
    { id: 'old-array-first', proof_reviewed_at: '2026-07-10T00:00:00.000Z' },
    { id: 'newest', proofReviewedAt: new Date('2026-07-12T00:00:00.000Z').getTime() },
    { id: 'middle', due_at: '2026-07-11T00:00:00.000Z' },
  ]);

  assert.deepEqual(sorted.map((quest) => quest.id), ['newest', 'middle', 'old-array-first']);
});

test('ordinary server proof policies allow only their single configured signal', () => {
  const cases = [
    ['self_check', false, false, false, 'auto_accept'],
    ['note', true, false, false, 'coach'],
    ['timer', false, false, true, 'coach'],
    ['photo', false, true, false, 'coach'],
    ['screenshot', false, true, false, 'coach'],
  ] as const;

  for (const [mode, noteRequired, attachmentRequired, timerRequired, reviewMode] of cases) {
    const [quest] = normalizeGeneratedOrdinaryQuests({
      quests: [{
        title: `${mode} quest`,
        description: 'Finish one concrete action.',
        verification_requirements: ['Done when the concrete action is finished.'],
        proof_policy: { mode, noteRequired, attachmentRequired, timerRequired, reviewMode },
      }],
    });
    const policy = quest.proof_policy;
    const requiredSignals = [policy.noteRequired, policy.attachmentRequired, policy.timerRequired].filter(Boolean).length;

    assert.equal(policy.mode, mode);
    assert.equal(policy.reviewMode, reviewMode);
    assert.equal(requiredSignals, mode === 'self_check' ? 0 : 1);
  }
});

test('proof review normalizes quality and next proof guidance', () => {
  const review = normalizeProofReview({
    decision: 'accepted',
    reasoning: 'Good enough, but the note is brief.',
    system_log: 'Proof accepted.',
    quality: 'accepted_weak',
    suggested_next_proof: 'Add a timer or one photo next time.',
  });
  const fallback = normalizeProofReview({
    decision: 'accepted',
    reasoning: 'Done.',
    system_log: 'Accepted.',
  });

  assert.equal(review.quality, 'accepted_weak');
  assert.equal(review.suggested_next_proof, 'Add a timer or one photo next time.');
  assert.equal(fallback.quality, 'accepted_strong');
  assert.ok(fallback.suggested_next_proof.length > 0);
});

test('adaptive proof checklist keeps simple quests light and hard quests stronger', () => {
  const outline = buildProofChecklist({
    title: 'Outline Your Next TikTok',
    difficulty: 'normal',
    stake: 2,
    verificationRequirements: ['Note (your outline)', 'Optional Timer (for 20 min)'],
  }, {
    note: 'Hook, visual idea, and caption angle.',
  });
  const post = buildProofChecklist({
    title: 'Post One TikTok Video',
    difficulty: 'hard',
    stake: 10,
    verificationRequirements: ['optional photo: A screenshot of the posted video screen.', 'note: The video title and time posted.'],
  }, {
    note: 'Posted the video and recorded the title.',
  });
  const postWithPhoto = buildProofChecklist({
    title: 'Post One TikTok Video',
    difficulty: 'hard',
    stake: 10,
    verificationRequirements: ['optional photo: A screenshot of the posted video screen.', 'note: The video title and time posted.'],
  }, {
    note: 'Posted the video and recorded the title.',
    hasPhoto: true,
  });

  assert.equal(outline.canSubmit, true);
  assert.equal(post.canSubmit, false);
  assert.ok(post.missingRequired.some((item) => item.toLowerCase().includes('photo')));
  assert.equal(postWithPhoto.canSubmit, true);
});

test('adaptive proof checklist treats any evidence image as the photo signal', () => {
  const checklist = buildProofChecklist({
    title: 'Post a launch screenshot',
    difficulty: 'hard',
    stake: 5,
    verificationRequirements: ['required screenshot: final posted state'],
  }, {
    note: 'Posted the launch update and captured the final screen.',
    photoCount: 2,
  });

  assert.equal(checklist.canSubmit, true);
  assert.ok(checklist.items.find((item) => item.key === 'photo')?.detail.includes('Up to 3'));
});

test('structured proof policies expose only configured proof controls', () => {
  const notePolicy = normalizeQuestProofPolicy({
    mode: 'note',
    noteRequired: true,
    attachmentRequired: false,
    timerRequired: false,
    reviewMode: 'coach',
  });
  const timerPolicy = normalizeQuestProofPolicy({
    mode: 'timer',
    noteRequired: false,
    attachmentRequired: false,
    timerRequired: true,
    reviewMode: 'coach',
  });
  const photoPolicy = normalizeQuestProofPolicy({
    mode: 'photo',
    noteRequired: false,
    attachmentRequired: true,
    timerRequired: false,
    reviewMode: 'coach',
  });

  const emptyNote = buildProofFormModel(notePolicy, {});
  const validNote = buildProofFormModel(notePolicy, { note: 'Done' });
  const recordedTimer = buildProofFormModel(timerPolicy, { recordedTimerSeconds: 1500 });
  const emptyPhoto = buildProofFormModel(photoPolicy, {});
  const validPhoto = buildProofFormModel(photoPolicy, { hasAttachment: true });

  assert.equal(emptyNote.showNote, true);
  assert.equal(emptyNote.showTimer, false);
  assert.equal(emptyNote.showAttachments, false);
  assert.equal(emptyNote.canSubmit, false);
  assert.equal(validNote.canSubmit, true);
  assert.equal(recordedTimer.showRecordedTimer, true);
  assert.equal(recordedTimer.showManualTimer, false);
  assert.equal(recordedTimer.canSubmit, true);
  assert.equal(emptyPhoto.showNote, true);
  assert.equal(emptyPhoto.noteRequired, false);
  assert.equal(emptyPhoto.attachmentsPrimary, true);
  assert.equal(emptyPhoto.canSubmit, false);
  assert.equal(validPhoto.canSubmit, true);
});

test('local proof review accepts plausible ordinary proof but keeps strict boss requirements', () => {
  const ordinaryPolicy = normalizeQuestProofPolicy({
    mode: 'note',
    noteRequired: true,
    attachmentRequired: false,
    timerRequired: false,
    reviewMode: 'coach',
  });
  const bossPolicy = normalizeQuestProofPolicy({
    mode: 'mixed',
    noteRequired: true,
    attachmentRequired: true,
    timerRequired: false,
    reviewMode: 'strict',
  });

  const ordinary = reviewProofLocally(ordinaryPolicy, { note: 'Finished the planned work.' });
  const missingBossPhoto = reviewProofLocally(bossPolicy, { note: 'Finished the boss gate.' });
  const completeBoss = reviewProofLocally(bossPolicy, {
    note: 'Finished the boss gate.',
    hasAttachment: true,
  });
  const state = activeState();
  const locallyCompleted = completeQuest(state, state.quests[0].id, {
    decision: ordinary.decision,
    quality: ordinary.quality,
    note: 'Finished the planned work.',
    reviewSource: 'local_rule',
  });

  assert.equal(ordinary.decision, 'accepted');
  assert.equal(ordinary.quality, 'accepted_weak');
  assert.equal(locallyCompleted.quests[0].status, 'complete');
  assert.equal(missingBossPhoto.decision, 'needs_more_evidence');
  assert.equal(completeBoss.decision, 'accepted');
});

test('self-check quests auto-accept locally without proof fields', () => {
  const policy = normalizeQuestProofPolicy({
    mode: 'self_check',
    noteRequired: false,
    attachmentRequired: false,
    timerRequired: false,
    reviewMode: 'auto_accept',
  });
  const form = buildProofFormModel(policy, {});
  const review = reviewProofLocally(policy, {});

  assert.equal(form.canSubmit, true);
  assert.equal(form.primaryActionLabel, 'CONFIRM COMPLETE');
  assert.equal(review.decision, 'accepted');
  assert.equal(review.missingRequired.length, 0);
});

test('accepted proof completes exactly once', () => {
  const state = activeState();
  const once = completeQuest(state, state.quests[0].id, acceptedProof({
    note: 'Finished once.',
    reviewSource: 'local_rule',
  }));
  const twice = completeQuest(once, state.quests[0].id, acceptedProof({
    note: 'Submitted twice.',
    reviewSource: 'local_rule',
  }));

  assert.equal(twice.xp, once.xp);
  assert.equal(twice.proofStreak, once.proofStreak);
  assert.equal(twice.quests[0].proofNote, once.quests[0].proofNote);
});

test('accepted proof presents its verdict and invokes completion exactly once', () => {
  let state: ProofReviewPresentationState<{ note: string }> = {
    draft: { note: 'Finished the planned work.' },
    decision: null,
    completionApplied: false,
  };
  let completionCount = 0;
  const complete = () => {
    completionCount += 1;
    return { applied: true, rewardLabel: '+50 EXP' };
  };

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const transition = presentProofReviewResult(state, 'accepted');
    state = transition.shouldApplyCompletion
      ? resolveProofCompletionResult(transition.state, complete()).state
      : transition.state;
  }

  assert.equal(completionCount, 1);
  assert.equal(state.decision, 'accepted');
  assert.equal(state.completionApplied, true);
});

test('failed accepted completion releases the claim and does not show a reward', () => {
  const claimed = presentProofReviewResult({
    draft: { note: 'Completed but stamina is too low.' },
    decision: null,
    completionApplied: false,
  }, 'accepted').state;
  const failed = resolveProofCompletionResult(claimed, {
    applied: false,
    error: 'LOW STAMINA / NEED 6',
  });

  assert.equal(failed.showResult, false);
  assert.equal(failed.rewardLabel, undefined);
  assert.equal(failed.state.decision, null);
  assert.equal(failed.state.completionApplied, false);
  assert.equal(failed.error, 'LOW STAMINA / NEED 6');
});

test('accepted completion result uses the actual awarded XP label', () => {
  const claimed = presentProofReviewResult({
    draft: { note: 'Completed with an XP multiplier.' },
    decision: null,
    completionApplied: false,
  }, 'accepted').state;
  const completed = resolveProofCompletionResult(claimed, {
    applied: true,
    rewardLabel: '+75 EXP',
  });

  assert.equal(completed.showResult, true);
  assert.equal(completed.rewardLabel, '+75 EXP');
  assert.equal(completed.state.decision, 'accepted');
  assert.equal(completed.state.completionApplied, true);
});

test('rejected proof preserves entered values when returning to edit', () => {
  const draft = {
    note: 'I completed the first half and saved a photo.',
    timerMinutes: '18',
    evidenceIds: ['proof-photo-1'],
  };
  const reviewed = presentProofReviewResult({
    draft,
    decision: null,
    completionApplied: false,
  }, 'rejected').state;
  const editing = editProofAfterReview(reviewed);

  assert.deepEqual(editing.draft, draft);
  assert.equal(editing.decision, null);
  assert.equal(editing.completionApplied, false);
});

test('failed upload metadata survives local acceptance and saved-state normalization', () => {
  const state = activeState();
  const completed = completeQuest(state, state.quests[0].id, acceptedProof({
    note: 'Finished with proof saved on this phone.',
    quality: 'accepted_weak',
    reviewSource: 'local_rule',
    hasLocalPhoto: true,
    evidenceItems: [{
      id: 'local-failed-upload',
      type: 'image',
      local_uri: 'file:///gatebound-proof.jpg',
      uploaded: false,
      local_only: true,
      upload_status: 'failed',
      upload_error: 'Network unavailable',
      source: 'camera',
      picked_at: 1000,
    }],
  }));
  const restored = normalizeSavedState(JSON.parse(JSON.stringify(completed)) as GameState);

  assert.equal(restored.quests[0].status, 'complete');
  assert.equal(restored.quests[0].proofQuality, 'accepted_weak');
  assert.equal(restored.quests[0].proofEvidenceItems?.[0]?.upload_status, 'failed');
  assert.equal(restored.quests[0].proofEvidenceItems?.[0]?.local_uri, 'file:///gatebound-proof.jpg');
});

test('recordProofReview stores non-accepted proof without completing quest', () => {
  const state = activeState();
  const reviewed = recordProofReview(state, state.quests[0].id, {
    decision: 'needs_more_evidence',
    note: 'I started but need a clearer visible result.',
    timerSeconds: 900,
    quality: 'needs_more_detail',
    suggestedNextProof: 'Add a screenshot or clearer finish state.',
    reviewSource: 'ai',
    hasLocalPhoto: false,
  });

  assert.equal(reviewed.quests[0].status, 'pending');
  assert.equal(reviewed.quests[0].proofDecision, 'needs_more_evidence');
  assert.equal(reviewed.quests[0].proofNote, 'I started but need a clearer visible result.');
  assert.equal(reviewed.quests[0].timerSeconds, 900);
  assert.equal(reviewed.quests[0].proofQuality, 'needs_more_detail');
  assert.equal(reviewed.quests[0].suggestedNextProof, 'Add a screenshot or clearer finish state.');
  assert.equal(reviewed.quests[0].proofSource, 'ai');
});

test('completeQuest routes needs-more-evidence proof through review without completion', () => {
  const state = activeState();
  const reviewed = completeQuest(state, state.quests[0].id, {
    decision: 'needs_more_evidence',
    note: 'Started, but the proof is not clear enough.',
    timerSeconds: 600,
    quality: 'needs_more_detail',
    suggestedNextProof: 'Add a visible finish state.',
    reviewSource: 'ai',
  });

  assert.equal(reviewed.quests[0].status, 'pending');
  assert.equal(reviewed.quests[0].proofDecision, 'needs_more_evidence');
  assert.equal(reviewed.quests[0].proofNote, 'Started, but the proof is not clear enough.');
  assert.equal(reviewed.xp, state.xp);
  assert.equal(reviewed.level, state.level);
  assert.equal(reviewed.proofStreak, state.proofStreak);
});

test('completeQuest routes rejected proof through review without completion', () => {
  const state = activeState();
  const reviewed = completeQuest(state, state.quests[0].id, {
    decision: 'rejected',
    note: 'Different task than the quest asked for.',
    quality: 'rejected',
    suggestedNextProof: 'Complete the requested task and resubmit.',
    reviewSource: 'ai',
  });

  assert.equal(reviewed.quests[0].status, 'pending');
  assert.equal(reviewed.quests[0].proofDecision, 'rejected');
  assert.equal(reviewed.quests[0].proofQuality, 'rejected');
  assert.equal(reviewed.xp, state.xp);
  assert.equal(reviewed.logs.some((log) => log.text.includes('complete. +')), false);
});

test('completeQuest requires accepted proof before awarding rewards', () => {
  const state = activeState();
  const reviewed = completeQuest(state, state.quests[0].id);

  assert.equal(reviewed.quests[0].status, 'pending');
  assert.equal(reviewed.quests[0].proofDecision, 'needs_more_evidence');
  assert.equal(reviewed.xp, state.xp);
  assert.equal(reviewed.proofStreak, state.proofStreak);
});

test('remote quest completion requires an accepted proof submission id', () => {
  const state = activeState();
  const remoteQuestId = '11111111-1111-4111-8111-111111111111';
  const remoteState = {
    ...state,
    quests: [{ ...state.quests[0], id: remoteQuestId }],
  };
  const missingProofId = completeQuest(remoteState, remoteQuestId, {
    decision: 'accepted',
    note: 'Proof accepted by AI but no linked record came back.',
    quality: 'accepted_strong',
    reviewSource: 'ai',
  });
  const completed = completeQuest(remoteState, remoteQuestId, {
    decision: 'accepted',
    note: 'Proof accepted by AI with linked record.',
    quality: 'accepted_strong',
    reviewSource: 'ai',
    proofSubmissionId: '22222222-2222-4222-8222-222222222222',
    attemptNumber: 2,
  });

  assert.equal(missingProofId.quests[0].status, 'pending');
  assert.equal(missingProofId.quests[0].proofDecision, 'needs_more_evidence');
  assert.equal(completed.quests[0].status, 'complete');
  assert.equal(completed.quests[0].proofSubmissionId, '22222222-2222-4222-8222-222222222222');
  assert.equal(completed.quests[0].proofAttemptCount, 2);
});

test('completeQuest stores accepted proof metadata for local memory', () => {
  const state = activeState();
  const completed = completeQuest(state, state.quests[0].id, {
    decision: 'accepted',
    note: 'Finished the concrete task and captured local proof.',
    timerSeconds: 1500,
    quality: 'accepted_weak',
    suggestedNextProof: 'Use AI review next time.',
    reviewSource: 'local_rule',
    hasLocalPhoto: true,
  });

  assert.equal(completed.quests[0].status, 'complete');
  assert.equal(completed.quests[0].proofDecision, 'accepted');
  assert.equal(completed.quests[0].proofNote, 'Finished the concrete task and captured local proof.');
  assert.equal(completed.quests[0].timerSeconds, 1500);
  assert.equal(completed.quests[0].proofQuality, 'accepted_weak');
  assert.equal(completed.quests[0].proofSource, 'local_rule');
  assert.equal(completed.quests[0].hasLocalPhoto, true);
});

test('completeQuest stores capped evidence items while preserving legacy photo path', () => {
  const state = activeState();
  const completed = completeQuest(state, state.quests[0].id, acceptedProof({
    photoPath: 'user-1/quest-proof-a.jpg',
    hasLocalPhoto: true,
    evidenceItems: [
      {
        id: 'evidence-a',
        type: 'image',
        local_uri: 'file:///local-a.jpg',
        storage_path: 'user-1/quest-proof-a.jpg',
        uploaded: true,
        local_only: false,
        upload_status: 'uploaded',
        source: 'camera',
        picked_at: 1000,
      },
      {
        id: 'evidence-b',
        type: 'image',
        local_uri: 'file:///local-b.jpg',
        uploaded: false,
        local_only: true,
        upload_status: 'local',
        source: 'library',
        picked_at: 2000,
      },
    ],
  }));

  assert.equal(completed.quests[0].proofPhotoPath, 'user-1/quest-proof-a.jpg');
  assert.equal(completed.quests[0].proofEvidenceCount, 2);
  assert.equal(completed.quests[0].proofEvidenceItems?.[0].storage_path, 'user-1/quest-proof-a.jpg');
  assert.equal(completed.quests[0].proofEvidenceItems?.[1].local_only, true);
  assert.equal(completed.quests[0].hasLocalPhoto, true);
});

test('normalizeSavedState backfills legacy photo proof into evidence items', () => {
  const state = activeState();
  const restored = normalizeSavedState({
    ...state,
    quests: [{
      ...state.quests[0],
      proofPhotoPath: 'user-1/legacy-proof.jpg',
      hasLocalPhoto: false,
    }],
  });

  assert.equal(restored.quests[0].proofPhotoPath, 'user-1/legacy-proof.jpg');
  assert.equal(restored.quests[0].proofEvidenceCount, 1);
  assert.equal(restored.quests[0].proofEvidenceItems?.[0].upload_status, 'uploaded');
});

test('chat response allows only safe local actions', () => {
  const state = activeState();
  const questId = state.quests[0].id;
  const openQuest = normalizeChatResponse({
    message: 'Start here.',
    next_action: 'Open the first quest.',
    action: {
      type: 'open_quest',
      label: 'Open quest',
      quest_id: questId,
      content: 'unused',
    },
  }, state);
  const denied = normalizeChatResponse({
    message: 'Bad action.',
    next_action: 'Mutate stats.',
    action: {
      type: 'grant_xp',
      label: 'Grant XP',
      quest_id: questId,
    },
  }, state);
  const wrongQuest = normalizeChatResponse({
    message: 'Wrong quest.',
    next_action: 'Open missing quest.',
    action: {
      type: 'open_quest',
      label: 'Open missing',
      quest_id: 'not-real',
    },
  }, state);
  const blankFocus = normalizeChatResponse({
    message: 'Focus tomorrow.',
    next_action: 'Show focus.',
    action: {
      type: 'tomorrow_focus',
      label: 'Show focus',
      content: '',
    },
  }, state);
  const blankStat = normalizeChatResponse({
    message: 'Stat context.',
    next_action: 'Explain stat.',
    action: {
      type: 'explain_stat',
      label: 'Explain stat',
      stat_key: 'INT',
      content: '',
    },
  }, state);

  assert.equal(openQuest.action?.type, 'open_quest');
  assert.equal(openQuest.action?.questId, questId);
  assert.equal(openQuest.action?.content, undefined);
  assert.equal(denied.action, undefined);
  assert.equal(wrongQuest.action, undefined);
  assert.equal(blankFocus.action?.type, 'tomorrow_focus');
  assert.ok(blankFocus.action?.content?.length);
  assert.equal(blankStat.action?.type, 'explain_stat');
  assert.ok(blankStat.action?.content?.includes('INT'));
});

test('system event payload stays compact for director updates', () => {
  const state = {
    ...activeState(),
    logs: Array.from({ length: 30 }).map((_, index) => ({
      id: `log-${index}`,
      type: 'AI' as const,
      text: `Verbose event history ${index} that should not be shipped to the model.`,
      timestamp: 1000 + index,
    })),
  };
  const payload = buildSystemEventPayload(state, 'quest_completed', {
    questId: state.quests[0].id,
    summary: 'Quest completed and proof accepted.',
  });
  const encoded = JSON.stringify(payload);

  assert.equal(payload.task, 'director_update');
  assert.equal(payload.event?.type, 'quest_completed');
  assert.ok(encoded.length <= payload.limits.totalMaxBytes);
  assert.equal(Object.prototype.hasOwnProperty.call(payload.snapshot, 'logs'), false);
});

test('compact AI payload includes learned memory without private proof text', () => {
  const base = activeState();
  const state = {
    ...base,
    quests: base.quests.map((quest, index) =>
      index === 0
        ? { ...quest, proofNote: 'private raw proof text should not be sent' }
        : quest,
    ),
    aiMemory: {
      ...base.aiMemory,
      avoidedQuestStats: ['SNS' as const],
      preferredProofTypes: ['photo' as const],
      motivatingTone: 'recovery' as const,
      failureReasons: ['proof_rejected' as const],
      blockers: ['energy dip after work'],
    },
  };
  const payload = buildCompactAiPayload(state, 'chat') as {
    snapshot: {
      memory: {
        avoidedQuestStats: string[];
        preferredProofTypes: string[];
        motivatingTone: string;
        failureReasons: string[];
      };
    };
    limits: { totalMaxBytes: number };
  };
  const encoded = JSON.stringify(payload).toLowerCase();

  assert.equal(payload.snapshot.memory.avoidedQuestStats[0], 'SNS');
  assert.equal(payload.snapshot.memory.preferredProofTypes[0], 'photo');
  assert.equal(payload.snapshot.memory.motivatingTone, 'recovery');
  assert.equal(payload.snapshot.memory.failureReasons[0], 'proof_rejected');
  assert.ok(encoded.length <= payload.limits.totalMaxBytes);
  assert.equal(encoded.includes('private raw proof text should not be sent'), false);
});

test('log feed defaults to the latest compact entries and reports hidden count', () => {
  const logs = Array.from({ length: 20 }, (_, index) => ({
    id: `log-${index}`,
    type: 'SYS' as const,
    text: `Log entry ${index}`,
    timestamp: index,
  }));

  const compact = buildLogFeed(logs);
  const expanded = buildLogFeed(logs, true);

  assert.equal(compact.entries.length, 12);
  assert.equal(compact.hiddenCount, 8);
  assert.equal(compact.entries[0].id, 'log-0');
  assert.equal(expanded.entries.length, 20);
  assert.equal(expanded.hiddenCount, 0);
});

test('system directive cannot mutate mechanics', () => {
  const state = activeState();
  const before = {
    xp: state.xp,
    level: state.level,
    rank: state.rank,
    stats: state.stats.map((stat) => stat.value).join(','),
  };
  const next = applySystemDirective(state, {
    notificationTitle: 'ARC SHIFT',
    systemMessage: 'Narrative changed only.',
    nextAction: 'Continue the current objective.',
    unlockHint: 'No mechanical unlock granted.',
    protocolPatch: {
      currentArc: 'Proof Gate Arc',
      hiddenTrial: 'Keep evidence clean.',
    },
  });

  assert.equal(next.xp, before.xp);
  assert.equal(next.level, before.level);
  assert.equal(next.rank, before.rank);
  assert.equal(next.stats.map((stat) => stat.value).join(','), before.stats);
  assert.equal(next.systemProtocol.currentArc, 'Proof Gate path');
  assert.ok(next.lastDirective?.systemMessage.includes('Narrative'));
});

test('system directive text is simplified for phone UI', () => {
  const directive = normalizeSystemDirective({
    notificationTitle: 'Mission Accomplished: Silent Execution',
    systemMessage: 'Diagnosis: validated your initial INT calibration and objective path.',
    nextAction: 'Proceed with the next objective.',
    unlockHint: 'Calibration arc reveals advanced options.',
  }, 'quest_completed');

  assert.equal(directive.notificationTitle, 'QUEST COMPLETE');
  assert.ok(!/calibr|objective|arc|Diagnosis/i.test(JSON.stringify(directive)));
  assert.ok(directive.systemMessage.includes('Read:'));
});

test('system directive protocol patch allows narrative fields only', () => {
  const state = activeState();
  const directive = normalizeSystemDirective({
    notificationTitle: 'PATCH',
    systemMessage: 'Unsafe patch requested.',
    nextAction: 'Ignore unsafe fields.',
    unlockHint: 'Narrative-only patch accepted.',
    protocolPatch: {
      currentArc: 'New Arc',
      rankPath: ['S: injected'],
      tokenBudget: { totalMaxBytes: 999999 },
      playerClass: 'Injected Class',
    } as any,
  });
  const next = applySystemDirective(state, directive);

  assert.equal(next.systemProtocol.currentArc, 'New path');
  assert.equal(next.systemProtocol.playerClass, state.systemProtocol.playerClass);
  assert.equal(next.systemProtocol.rankPath.join('|'), state.systemProtocol.rankPath.join('|'));
  assert.equal(next.systemProtocol.tokenBudget.totalMaxBytes, 5200);
});

test('fallback system directive works when remote AI is unavailable', () => {
  const directive = createFallbackSystemDirective(activeState(), 'daily_reset');

  assert.ok(directive.notificationTitle.length > 0);
  assert.ok(directive.systemMessage.length > 0);
  assert.ok(directive.nextAction.length > 0);
  assert.ok(directive.unlockHint.length > 0);
});

test('daily clear directive summarizes a completed quest cycle', () => {
  const state = activeState();
  const directive = createFallbackSystemDirective(
    {
      ...state,
      quests: state.quests.map((quest) => ({ ...quest, status: 'complete' as const })),
      dailyStreak: 1,
    },
    'daily_clear',
  );
  const payload = buildSystemEventPayload(state, 'daily_clear', {
    summary: 'All daily quests were completed.',
  });

  assert.equal(payload.event?.type, 'daily_clear');
  assert.ok(directive.systemMessage.toLowerCase().includes('clear'));
  assert.ok(directive.nextAction.length > 0);
});

test('title progress exposes deterministic evolution requirements', () => {
  const state = {
    ...activeState(),
    proofStreak: 7,
  };
  const progress = getTitleProgress(state, 'PROOF_BEARER');

  assert.equal(progress.current, 7);
  assert.equal(progress.target, 10);
  assert.equal(progress.complete, false);
  assert.ok(progress.label.includes('proof'));
});

test('new title unlocks are detected after deterministic progression', () => {
  const state = {
    ...activeState(),
    proofStreak: 9,
  };
  const completed = completeWithProof(state, state.quests[0].id);
  const unlocked = getNewlyUnlockedTitles(state, completed);

  assert.ok(unlocked.some((title) => title.key === 'PROOF_BEARER'));
});

test('equipped title state is explicit and mechanical titles can affect penalties', () => {
  const active = activeState();
  const base = {
    ...active,
    hp: 80,
    failedQuestCount: 3,
    titles: active.titles.map((title) =>
      title.key === 'IRON_WILL' ? { ...title, unlocked: true } : title,
    ),
  };
  const normal = failQuest({ ...base, equippedTitleKey: null }, base.quests[0].id);
  const equipped = failQuest(equipTitle(base, 'IRON_WILL'), base.quests[0].id);

  assert.equal(equipped.equippedTitleKey, 'IRON_WILL');
  assert.ok(equipped.hp > normal.hp);
});

test('active skill levels scale deterministic effects', () => {
  const now = new Date('2026-05-17T20:00:00+07:00').getTime();
  const base = activeState();
  const timeState = {
    ...base,
    mp: 100,
    skills: base.skills.map((skill) =>
      skill.key === 'TIME_EXTEND' ? { ...skill, unlocked: true, level: 2, cooldownUntil: null } : skill,
    ),
  };
  const breakdownState = {
    ...base,
    mp: 100,
    skills: base.skills.map((skill) =>
      skill.key === 'BREAKDOWN' ? { ...skill, unlocked: true, level: 3, cooldownUntil: null } : skill,
    ),
  };
  const rerollState = {
    ...base,
    mp: 100,
    skills: base.skills.map((skill) =>
      skill.key === 'REROLL' ? { ...skill, unlocked: true, level: 2, cooldownUntil: null } : skill,
    ),
  };

  const extended = useSkill(timeState, 'TIME_EXTEND', undefined, now);
  const brokenDown = useSkill(breakdownState, 'BREAKDOWN', breakdownState.quests[0].id, now);
  const rerolled = useSkill(rerollState, 'REROLL', rerollState.quests[0].id, now);

  assert.equal(extended.quests[0].dueAt, timeState.quests[0].dueAt + 4 * 60 * 60 * 1000);
  assert.equal(brokenDown.quests[0].breakdown?.length, 5);
  assert.equal(rerolled.quests[0].stake, Math.max(1, rerollState.quests[0].stake - 2));
});

test('system reward passives and class paths affect completion without changing proof rules', () => {
  const base = activeState();
  const state = {
    ...base,
    xp: 0,
    stamina: 20,
    stats: base.stats.map((stat) =>
      stat.key === 'STR' ? { ...stat, value: 40 } : stat.key === 'SNS' ? { ...stat, value: 40 } : stat,
    ),
    titles: [
      ...base.titles,
      {
        key: 'SYS_CLASS_EXECUTOR',
        name: 'EXECUTOR',
        icon: 'hammer',
        unlocked: true,
        desc: 'Class path.',
        effect: 'Class passive.',
        effectType: 'identity' as const,
        origin: 'system' as const,
      },
      {
        key: 'SYS_TITLE_EXECUTION_PATH',
        name: 'DONE MAKER',
        icon: 'hammer',
        unlocked: true,
        desc: 'Execution title.',
        effect: 'Execution passive.',
        effectType: 'identity' as const,
        origin: 'system' as const,
      },
      {
        key: 'SYS_TITLE_PROOF_PATH',
        name: 'PROOF EYE',
        icon: 'eye',
        unlocked: true,
        desc: 'Proof title.',
        effect: 'Proof passive.',
        effectType: 'identity' as const,
        origin: 'system' as const,
      },
    ],
    skills: [
      ...base.skills,
      {
        key: 'SYS_SKILL_POWER_FINISH',
        name: 'FINISH MARK',
        icon: 'check-circle-2',
        level: 1,
        maxLevel: 1,
        unlocked: true,
        type: 'passive' as const,
        mpCost: 0,
        cd: 'PASSIVE',
        cooldownHours: 0,
        cooldownUntil: null,
        unlockRequirement: 'System reward drop.',
        desc: 'Passive.',
        origin: 'system' as const,
      },
      {
        key: 'SYS_SKILL_PROOF_FOCUS',
        name: 'PROOF READ',
        icon: 'eye',
        level: 1,
        maxLevel: 1,
        unlocked: true,
        type: 'passive' as const,
        mpCost: 0,
        cd: 'PASSIVE',
        cooldownHours: 0,
        cooldownUntil: null,
        unlockRequirement: 'System reward drop.',
        desc: 'Passive.',
        origin: 'system' as const,
      },
    ],
    quests: [
      {
        ...base.quests[0],
        statKey: 'STR' as const,
        difficulty: 'hard' as const,
        xpReward: 150,
      },
    ],
  };
  const denied = completeQuest(state, state.quests[0].id);
  const completed = completeWithProof(state, state.quests[0].id, { quality: 'accepted_strong' });

  assert.equal(denied.quests[0].status, 'pending');
  assert.ok(completed.xp > 170);
  assert.ok(completed.stamina > 14);
  assert.equal(completed.stats.map((stat) => stat.value).join(','), state.stats.map((stat) => stat.value).join(','));
});

test('AI reward flavor can rename system drops without changing mechanics', () => {
  const state = {
    ...activeState(),
    proofStreak: 1,
  };
  const completed = completeWithProof(state, state.quests[0].id);
  const reward = completed.titles.find((title) => title.key === 'SYS_TITLE_FIRST_PROOF');

  assert.ok(reward);

  const flavored = applySystemRewardFlavor(completed, {
    kind: 'title',
    key: 'SYS_TITLE_FIRST_PROOF',
    name: 'FIRST GATE WITNESS',
    icon: 'diamond',
    desc: 'The System named the first proof signal.',
    effect: 'Flavor only. No extra stats or XP.',
    xp: 9999,
    level: 99,
  } as any);

  const nextReward = flavored.titles.find((title) => title.key === 'SYS_TITLE_FIRST_PROOF');
  assert.equal(nextReward?.name, 'FIRST GATE WITNESS');
  assert.equal(nextReward?.icon, 'diamond');
  assert.equal(flavored.xp, completed.xp);
  assert.equal(flavored.level, completed.level);
  assert.equal(flavored.rank, completed.rank);
  assert.equal(flavored.stats.map((stat) => stat.value).join(','), completed.stats.map((stat) => stat.value).join(','));
});

test('AI reward flavor cannot create rewards before deterministic trigger', () => {
  const state = activeState();
  const flavored = applySystemRewardFlavor(state, {
    kind: 'skill',
    key: 'SYS_SKILL_PROOF_SENSE',
    name: 'TRACE MEMORY',
    icon: 'spark',
    desc: 'Should not exist yet.',
  });

  assert.equal(flavored.skills.some((skill) => skill.key === 'SYS_SKILL_PROOF_SENSE'), false);
  assert.equal(flavored.logs[0]?.text.includes('TRACE MEMORY'), false);
});

test('class evolution signal appears after deterministic foundation proof', () => {
  const state = {
    ...activeState(),
    xp: 700,
    level: 3,
    proofStreak: 2,
    completedCycles: 2,
    stats: activeState().stats.map((stat) => stat.key === 'STR' ? { ...stat, value: 8 } : stat),
    aiMemory: {
      ...activeState().aiMemory,
      preferredQuestStats: ['STR' as const],
    },
  };
  const completed = completeWithProof(state, state.quests[0].id);
  const classSignal = completed.titles.find((title) => title.key === 'SYS_CLASS_EXECUTOR');
  const candidates = getSystemEvolutionCandidates(state, completed);
  const path = getClassPathSignal(completed);

  assert.ok(classSignal);
  assert.equal(classSignal?.origin, 'system');
  assert.equal(path.key, 'EXECUTOR');
  assert.equal(candidates.some((candidate) => candidate.kind === 'class' && candidate.key === 'SYS_CLASS_EXECUTOR'), true);
});

test('AI class evolution can rename class path without changing mechanics', () => {
  const state = {
    ...activeState(),
    xp: 700,
    level: 3,
    proofStreak: 2,
    completedCycles: 2,
    stats: activeState().stats.map((stat) => stat.key === 'STR' ? { ...stat, value: 8 } : stat),
    aiMemory: {
      ...activeState().aiMemory,
      preferredQuestStats: ['STR' as const],
    },
  };
  const completed = completeWithProof(state, state.quests[0].id);
  const evolved = applySystemEvolutionFlavor(completed, {
    kind: 'class',
    key: 'SYS_CLASS_EXECUTOR',
    name: 'GATE BUILDER',
    icon: 'diamond',
    desc: 'The first stable class path formed from repeated proof.',
    effect: 'Flavor only. No extra stats or XP.',
    branch: 'Foundation Gate Path',
    xp: 9999,
    level: 99,
  } as any);
  const classTitle = evolved.titles.find((title) => title.key === 'SYS_CLASS_EXECUTOR');

  assert.equal(evolved.systemProtocol.playerClass, 'GATE BUILDER');
  assert.equal(evolved.systemProtocol.currentArc, 'Foundation Gate Path');
  assert.equal(classTitle?.name, 'GATE BUILDER');
  assert.equal(evolved.xp, completed.xp);
  assert.equal(evolved.level, completed.level);
  assert.equal(evolved.rank, completed.rank);
  assert.equal(evolved.stats.map((stat) => stat.value).join(','), completed.stats.map((stat) => stat.value).join(','));
});

test('AI skill evolution can branch unlocked skills only', () => {
  const state = activeState();
  const evolved = applySystemEvolutionFlavor(state, {
    kind: 'skill',
    key: 'BREAKDOWN',
    name: 'MICRO GATE SPLIT',
    icon: 'spark',
    desc: 'Break a quest into smaller gates.',
    effect: 'Flavor only. No cooldown or cost change.',
  });
  const denied = applySystemEvolutionFlavor(state, {
    kind: 'skill',
    key: 'REROLL',
    name: 'LOCKED BRANCH',
    desc: 'Should not update locked skills.',
  });

  assert.equal(evolved.skills.find((skill) => skill.key === 'BREAKDOWN')?.name, 'MICRO GATE SPLIT');
  assert.equal(evolved.skills.find((skill) => skill.key === 'BREAKDOWN')?.mpCost, state.skills.find((skill) => skill.key === 'BREAKDOWN')?.mpCost);
  assert.equal(denied.skills.find((skill) => skill.key === 'REROLL')?.name, 'REROLL');
});

test('boss gate appears on deterministic gate cycle and can request AI flavor', () => {
  const state = {
    ...activeState(),
    questCycle: 6,
  };
  const next = regenerateQuests(state);
  const bossQuest = next.quests.find((quest) => quest.difficulty === 'boss');
  const candidates = getBossGateFlavorCandidates(state, next);

  assert.ok(bossQuest);
  assert.equal(candidates.length, 1);
  assert.equal(candidates[0].key, bossQuest?.id);
});

test('boss gate ladder exposes warning prep result history and unlock clue deterministically', () => {
  const warning = {
    ...activeState(),
    questCycle: 5,
  };
  const prep = {
    ...activeState(),
    questCycle: 6,
  };
  const active = regenerateQuests(prep);
  const bossQuest = active.quests.find((quest) => quest.difficulty === 'boss');
  const cleared = completeWithProof(active, bossQuest?.id ?? '');
  const warningLadder = getBossGateLadder(warning);
  const prepLadder = getBossGateLadder(prep);
  const activeLadder = getBossGateLadder(active);
  const clearedLadder = getBossGateLadder(cleared);

  assert.ok(bossQuest);
  assert.equal(warningLadder.phase, 'warning');
  assert.equal(warningLadder.cyclesUntilBoss, 2);
  assert.equal(warningLadder.unlockClue, 'Clear 2 cycle(s) to reveal the next boss gate.');
  assert.equal(prepLadder.phase, 'prep');
  assert.equal(prepLadder.unlockClue, 'Clear this cycle to reveal the next boss gate.');
  assert.equal(activeLadder.phase, 'active');
  assert.equal(activeLadder.activeBossQuestId, bossQuest?.id);
  assert.equal(activeLadder.history[0].status, 'pending');
  assert.equal(clearedLadder.phase, 'result');
  assert.equal(clearedLadder.steps.find((step) => step.key === 'result')?.state, 'complete');
  assert.equal(clearedLadder.history.some((entry) => entry.status === 'complete' && entry.title.includes('Boss')), true);
  assert.equal(cleared.logs.some((log) => log.text.startsWith('BOSS GATE CLEARED:')), true);
  assert.equal(active.logs.some((log) => log.text.startsWith('BOSS WARNING:')), true);
});

test('living arc signal exposes weekly observation without private proof text', () => {
  const state = {
    ...activeState(),
    questCycle: 6,
    proofStreak: 4,
    aiMemory: {
      ...activeState().aiMemory,
      proofQualityTrend: 'weak' as const,
      weakestStat: 'SNS' as const,
      bestCompletionHour: 21,
      blockers: ['scope creep'],
    },
  };
  const signal = getLivingArcSignal(state);

  assert.equal(signal.name, 'Awakening Gate');
  assert.equal(signal.badge, 'PRESSURE');
  assert.equal(signal.dayLabel, 'DAY 6/7');
  assert.equal(signal.diagnosis.includes('Proof quality is weak'), true);
  assert.equal(signal.watchSignals.some((item) => item.label === 'WINDOW' && item.value === '9PM'), true);
  assert.equal(JSON.stringify(signal).includes('proof note'), false);
});

test('class path signal scores behavior-derived classes before unlock', () => {
  const state = {
    ...activeState(),
    level: 2,
    proofStreak: 2,
    completedCycles: 3,
    stats: activeState().stats.map((stat) => stat.key === 'STR' ? { ...stat, value: 9 } : stat),
    aiMemory: {
      ...activeState().aiMemory,
      preferredQuestStats: ['STR' as const],
    },
  };
  const signal = getClassPathSignal(state);

  assert.equal(signal.key, 'EXECUTOR');
  assert.equal(signal.badge, 'FORMING');
  assert.equal(signal.titleKey, 'SYS_CLASS_EXECUTOR');
  assert.equal(signal.clues.some((clue) => clue.label === 'CYCLES' && clue.value === '3/2'), true);
  assert.equal(signal.effect.includes('+4% quest XP'), true);
});

test('AI boss gate flavor cannot change quest mechanics', () => {
  const state = {
    ...activeState(),
    questCycle: 6,
  };
  const next = regenerateQuests(state);
  const bossQuest = next.quests.find((quest) => quest.difficulty === 'boss');

  assert.ok(bossQuest);

  const flavored = applyBossGateFlavor(next, {
    key: bossQuest!.id,
    title: 'First Gate: Proof Breaker',
    description: 'Face one focused work block and return with proof.',
    verify: 'Submit note, timer, and proof.',
    reasoning: 'The gate formed from repeated daily clears.',
    xpReward: 9999,
    stake: 99,
    difficulty: 'easy',
  } as any);
  const updatedBoss = flavored.quests.find((quest) => quest.id === bossQuest!.id);
  const denied = applyBossGateFlavor(next, {
    key: next.quests[0].id,
    title: 'Not A Boss',
    description: 'Should not update normal quest.',
  });

  assert.equal(updatedBoss?.title, 'First Gate: Proof Breaker');
  assert.equal(updatedBoss?.xpReward, bossQuest?.xpReward);
  assert.equal(updatedBoss?.stake, bossQuest?.stake);
  assert.equal(updatedBoss?.difficulty, 'boss');
  assert.equal(denied.quests[0].title, next.quests[0].title);
});

test('initializeProfileWithQuests can use an AI-authored system protocol', () => {
  const protocol = normalizeSystemProtocol({
    version: 1,
    playerClass: 'Awakened Builder',
    currentArc: 'Prototype Gate Arc',
    hiddenTrial: 'Prove the app can survive real user pressure.',
    systemVoice: 'Direct System voice.',
  });
  const state = initializeProfileWithQuests(
    {
      name: 'Dara',
      focus: 'ship cloud quests',
      goals: ['finish auth'],
      systemPersona: 'MENTOR',
      baseline: 'advanced',
      pressureLevel: 'standard',
      dailyMinutes: 60,
      proofStyle: 'note',
    },
    [
      {
        id: 'db-quest-123',
        title: 'Cloud Link',
        description: 'Connect the app to the backend.',
        stat_key: 'INT',
        difficulty: 'normal',
        xp_reward: 120,
        stake: 3,
        verification_requirements: ['note', 'timer'],
        ai_reasoning: 'Backend integration is the current bottleneck.',
        due_at: '2026-05-16T21:00:00.000Z',
      },
    ],
    protocol,
  );

  assert.equal(state.systemProtocol.playerClass, 'Awakened Builder');
  assert.equal(state.systemProtocol.currentArc, 'Prototype Gate path');
  assert.equal(state.systemProtocol.tokenBudget.totalMaxBytes, 5200);
});

test('normalizeSystemProtocol clamps oversized AI protocol fields', () => {
  const longText = 'x'.repeat(1000);
  const protocol = normalizeSystemProtocol({
    version: 1,
    playerClass: longText,
    currentArc: longText,
    rankPath: Array.from({ length: 20 }).map((_, index) => `${index}-${longText}`),
    tokenBudget: { protocolMaxBytes: 9999, snapshotMaxBytes: 9999, eventMaxBytes: 9999, totalMaxBytes: 9999 },
  });

  assert.equal(protocol.playerClass.length <= 48, true);
  assert.equal(protocol.rankPath.length, 4);
  assert.equal(protocol.tokenBudget.totalMaxBytes, 5200);
});

test('initializeProfileWithQuests accepts AI quest text while local code owns the 24 hour deadline', () => {
  const originalNow = Date.now;
  const startedAt = new Date('2026-05-17T20:00:00+07:00').getTime();
  Date.now = () => startedAt;

  try {
    const state = initializeProfileWithQuests(
      {
        name: 'Dara',
        focus: 'ship cloud quests',
        goals: ['finish auth'],
        systemPersona: 'MENTOR',
        baseline: 'advanced',
        pressureLevel: 'standard',
        dailyMinutes: 1440,
        proofStyle: 'note',
      },
      [
        {
          id: 'db-quest-123',
          title: 'Cloud Link',
          description: 'Connect the app to the backend.',
          stat_key: 'INT',
          difficulty: 'normal',
          xp_reward: 120,
          stake: 3,
          verification_requirements: ['note', 'timer'],
          ai_reasoning: 'Backend integration is the current bottleneck.',
          due_at: '2026-05-16T21:00:00.000Z',
        },
      ],
    );

    assert.equal(state.scanComplete, true);
    assert.equal(state.quests.length, 1);
    assert.equal(state.quests[0].id, 'db-quest-123');
    assert.equal(state.quests[0].title, 'Cloud Link');
    assert.equal(state.quests[0].statKey, 'INT');
    assert.equal(state.quests[0].xpReward, 120);
    assert.equal(state.quests[0].dueAt, startedAt + 24 * 60 * 60 * 1000);
    assert.equal(state.logs[0].text.includes('System Gate created'), true);
  } finally {
    Date.now = originalNow;
  }
});

test('shouldRunDailyReset waits for the quest due time before firing', () => {
  const now = new Date('2026-05-16T10:00:00.000Z').getTime();
  const futureDueAt = new Date('2026-05-16T21:00:00.000Z').getTime();
  const pastDueAt = new Date('2026-05-16T04:00:00.000Z').getTime();

  assert.equal(shouldRunDailyReset(now, futureDueAt, null), false);
  assert.equal(shouldRunDailyReset(now, pastDueAt, null), true);
  assert.equal(shouldRunDailyReset(now, pastDueAt, now), false);
});

test('calculateCycleDeadline creates a full 24 hour quest window by default', () => {
  const startedAt = new Date('2026-05-17T20:00:00+07:00').getTime();
  const deadline = calculateCycleDeadline(startedAt);

  assert.equal(deadline - startedAt, 24 * 60 * 60 * 1000);
});

test('regenerateQuests gives new local quests the profile cycle window', () => {
  const originalNow = Date.now;
  const startedAt = new Date('2026-05-17T20:00:00+07:00').getTime();
  Date.now = () => startedAt;

  try {
    const next = regenerateQuests(activeState());

    assert.equal(next.quests.every((quest) => quest.dueAt - startedAt === activeState().profile!.dailyMinutes * 60 * 1000), true);
  } finally {
    Date.now = originalNow;
  }
});

test('regenerateQuests can anchor an auto cycle to the gate open time', () => {
  const originalNow = Date.now;
  const gateOpenAt = new Date('2026-05-19T08:30:00+07:00').getTime();
  const openedLaterAt = new Date('2026-05-19T10:00:00+07:00').getTime();
  Date.now = () => openedLaterAt;

  try {
    const base = activeState();
    const completed = {
      ...base,
      quests: base.quests.map((quest) => ({ ...quest, status: 'complete' as const })),
    };
    const next = regenerateQuests(completed, gateOpenAt);

    assert.equal(next.lastQuestGenAt, gateOpenAt);
    assert.equal(next.quests.every((quest) => quest.dueAt - gateOpenAt === base.profile!.dailyMinutes * 60 * 1000), true);
  } finally {
    Date.now = originalNow;
  }
});

test('local Main Gate varies by cycle while staying deterministic and single-signal', () => {
  const originalNow = Date.now;
  const startedAt = new Date('2026-05-17T20:00:00+07:00').getTime();
  Date.now = () => startedAt;

  try {
    const base = activeState();
    const signature = (quests: typeof base.quests) =>
      quests.map(({ title, description, statKey, difficulty, verify, xpReward, stake, breakdown }) => ({
        title,
        description,
        statKey,
        difficulty,
        verify,
        xpReward,
        stake,
        breakdown,
      }));
    const generateCycle = (cycle: number) => regenerateQuests({
      ...base,
      questCycle: cycle - 1,
      quests: base.quests.map((quest) => ({ ...quest, status: 'complete' as const })),
    }).quests;

    const earlyCycles = [2, 3, 4, 5, 6].map(generateCycle);
    const cycleSignatures = earlyCycles.map(signature);
    const repeatedCycleFour = signature(generateCycle(4));
    const allEarlyQuests = earlyCycles.flat();
    const bossCycle = generateCycle(7);

    assert.ok(new Set(cycleSignatures.map((item) => JSON.stringify(item))).size > 1);
    assert.deepEqual(repeatedCycleFour, cycleSignatures[2]);
    assert.equal(earlyCycles.every((quests) => quests.length === 1), true);
    assert.equal(allEarlyQuests.every((quest) => quest.verify.startsWith('Done when')), true);
    assert.equal(allEarlyQuests.every((quest) => {
      const policy = quest.proofPolicy!;
      return [policy.noteRequired, policy.attachmentRequired, policy.timerRequired].filter(Boolean).length <= 1;
    }), true);
    assert.equal(allEarlyQuests.every((quest) => quest.dueAt - startedAt === base.profile!.dailyMinutes * 60 * 1000), true);
    assert.equal(allEarlyQuests.some((quest) => quest.difficulty === 'boss'), false);
    assert.equal(bossCycle.filter((quest) => quest.difficulty !== 'boss').length, 1);
    assert.equal(bossCycle.filter((quest) => quest.difficulty === 'boss').length, 1);
  } finally {
    Date.now = originalNow;
  }
});

test('long-tail local quest arcs rotate weekly after the second week', () => {
  const base = activeState();
  const cycle15Arc = getLocalQuestArcPlan(15);
  const cycle22Arc = getLocalQuestArcPlan(22);
  const cycle15 = buildLocalQuestDrafts({
    profile: base.profile!,
    stats: base.stats,
    cycle: 15,
    questCount: 4,
    memory: {
      strongestStat: 'INT',
      weakestStat: 'VIT',
    },
  });

  assert.equal(cycle15Arc.isLongTail, true);
  assert.equal(cycle15Arc.week, 3);
  assert.equal(cycle15Arc.cycleInWeek, 1);
  assert.ok(cycle15Arc.name !== cycle22Arc.name);
  assert.equal(cycle15.length, 1);
  assert.ok(cycle15.some((quest) => quest.arc.includes(cycle15Arc.name)));
  assert.ok(cycle15.some((quest) => quest.reasoning.includes('Week 3, day 1')));
  assert.ok(cycle15.every((quest) => quest.verify.startsWith('Done when')));
  assert.equal(cycle15.every((quest) => {
    if (quest.difficulty === 'easy') return quest.xpReward >= 50 && quest.xpReward <= 110 && quest.stake >= 1 && quest.stake <= 4;
    if (quest.difficulty === 'normal') return quest.xpReward >= 80 && quest.xpReward <= 150 && quest.stake >= 1 && quest.stake <= 4;
    if (quest.difficulty === 'hard') return quest.xpReward >= 120 && quest.xpReward <= 220 && quest.stake >= 1 && quest.stake <= 4;
    return quest.xpReward >= 250 && quest.xpReward <= 420 && quest.stake >= 5 && quest.stake <= 6;
  }), true);
});

test('long-tail failure memory resizes the focus path without creating weak-stat filler', () => {
  const base = activeState();
  const memory = {
    strongestStat: 'INT' as const,
    weakestStat: 'SNS' as const,
    repeatedFailures: ['VIT' as const],
    avoidedQuestStats: ['VIT' as const],
    failureReasons: ['missed_reset'],
    motivatingTone: 'recovery' as const,
  };
  const eventBeforeLongTail = getRepeatedFailureEvent(memory, 14);
  const event = getRepeatedFailureEvent(memory, 15);
  const drafts = buildLocalQuestDrafts({
    profile: base.profile!,
    stats: base.stats,
    cycle: 15,
    questCount: 4,
    memory,
  });

  assert.equal(eventBeforeLongTail, undefined);
  assert.equal(event?.statKey, 'VIT');
  assert.equal(drafts.length, 1);
  assert.equal(drafts[0].statKey === 'VIT', false);
  assert.ok(drafts[0].reasoning.includes(base.profile!.focus));
  assert.ok(drafts[0].verify.startsWith('Done when'));
  assert.equal(drafts[0].difficulty === 'boss', false);
});

test('local fallback creates one focus-linked Main Gate with one proof signal', () => {
  const base = activeState();
  const drafts = buildLocalQuestDrafts({
    profile: {
      ...base.profile!,
      focus: 'Ship Gatebound proof flow',
      goals: ['Finish the Android release', 'Unrelated fitness target', 'Unrelated social target'],
      dailyMinutes: 30,
    },
    stats: base.stats.map((stat) => stat.key === 'VIT' ? { ...stat, value: 1 } : stat),
    cycle: 3,
    questCount: 4,
    recentPath: 'Proof flow polish',
    memory: {
      weakestStat: 'VIT',
      repeatedFailures: ['VIT'],
      avoidedQuestStats: ['VIT'],
      motivatingTone: 'recovery',
    },
  });

  assert.equal(drafts.length, 1);
  assert.equal(drafts[0].difficulty === 'boss', false);
  assert.equal(drafts[0].statKey === 'VIT', false);
  assert.ok(`${drafts[0].description} ${drafts[0].reasoning}`.includes('Proof flow polish'));
  assert.equal(`${drafts[0].description} ${drafts[0].reasoning}`.includes('Unrelated fitness target'), false);
  assert.equal(`${drafts[0].description} ${drafts[0].reasoning}`.includes('Unrelated social target'), false);
  assert.equal(drafts[0].proofTypes.length, 1);
  assert.ok(drafts[0].verify.startsWith('Done when'));
});

test('ordinary local completion criteria omit proof-choice instructions', () => {
  const base = activeState();
  const proofCheck = Array.from({ length: 40 }, (_, index) => buildLocalQuestDrafts({
    profile: {
      ...base.profile!,
      focus: 'Review proof quality',
      goals: [],
    },
    stats: base.stats,
    cycle: index + 2,
  }).find((quest) => quest.title === 'Proof Check')).find(Boolean);

  assert.ok(proofCheck);
  assert.equal(/screenshot|photo|note|timer/i.test(proofCheck?.verify ?? ''), false);
});

test('scheduled Boss Gates preserve legacy focus and proof priority', () => {
  const base = activeState();
  const drafts = buildLocalQuestDrafts({
    profile: {
      ...base.profile!,
      focus: 'Ship Gatebound proof flow',
      goals: ['Finish the Android release'],
      proofStyle: 'timer',
    },
    stats: base.stats,
    cycle: 7,
    recentPath: 'Recent ordinary continuation',
    memory: {
      strongestStat: 'INT',
      preferredProofTypes: ['screenshot'],
    },
  });
  const boss = drafts.find((quest) => quest.difficulty === 'boss');

  assert.ok(boss);
  assert.deepEqual(boss?.proofTypes, ['screenshot', 'timer', 'note']);
  assert.ok(boss?.description.includes('Ship Gatebound proof flow'));
  assert.equal(`${boss?.description} ${boss?.reasoning}`.includes('Recent ordinary continuation'), false);
});

test('new local cycles contain one ordinary Main Gate and preserve scheduled Boss Gates', () => {
  const base = activeState();
  const generateAfter = (questCycle: number) => regenerateQuests({
    ...base,
    questCycle,
    quests: [{ ...base.quests[0], title: 'Current proof path', status: 'complete' as const }],
  });
  const ordinaryCycle = generateAfter(2);
  const bossCycle = generateAfter(6);

  assert.equal(ordinaryCycle.quests.length, 1);
  assert.equal(ordinaryCycle.quests[0].difficulty === 'boss', false);
  assert.equal(bossCycle.quests.filter((quest) => quest.difficulty !== 'boss').length, 1);
  assert.equal(bossCycle.quests.filter((quest) => quest.difficulty === 'boss').length, 1);
});

test('regenerateQuests continues the newest resolved path regardless of array order', () => {
  const base = activeState();
  const older = {
    ...base.quests[0],
    id: 'older-resolved-path',
    title: 'Old proof cleanup',
    status: 'complete' as const,
    proofReviewedAt: 100,
  };
  const newer = {
    ...base.quests[0],
    id: 'newer-resolved-path',
    title: 'Current Android release path',
    description: 'Finish the signed Android release candidate.',
    status: 'failed' as const,
    proofReviewedAt: 200,
  };
  const next = regenerateQuests({
    ...base,
    quests: [older, newer],
  });
  const ordinary = next.quests.find((quest) => quest.difficulty !== 'boss');

  assert.ok(ordinary);
  assert.ok(`${ordinary?.description} ${ordinary?.reasoning}`.includes(newer.title));
  assert.ok(`${ordinary?.description} ${ordinary?.reasoning}`.includes(newer.description));
  assert.equal(`${ordinary?.description} ${ordinary?.reasoning}`.includes(older.title), false);
});

test('failQuest stamps the real resolution time used by the next continuity path', () => {
  const originalNow = Date.now;
  const failedAt = new Date('2026-07-15T09:00:00.000Z').getTime();
  Date.now = () => failedAt;

  try {
    const base = activeState();
    const older = {
      ...base.quests[0],
      id: 'older-completed-path',
      title: 'Old completed path',
      status: 'complete' as const,
      proofReviewedAt: failedAt - 60_000,
    };
    const justFailed = {
      ...base.quests[0],
      id: 'just-failed-path',
      title: 'Repair Android release signing',
      description: 'Resolve the current release signing blocker.',
      status: 'pending' as const,
      dueAt: failedAt + 60_000,
    };
    const failed = failQuest({ ...base, quests: [older, justFailed] }, justFailed.id);
    const resolved = failed.quests.find((quest) => quest.id === justFailed.id);
    const next = regenerateQuests(failed, failedAt + 1);
    const ordinary = next.quests.find((quest) => quest.difficulty !== 'boss');

    assert.equal(resolved?.proofReviewedAt, failedAt);
    assert.ok(`${ordinary?.description} ${ordinary?.reasoning}`.includes(justFailed.title));
  } finally {
    Date.now = originalNow;
  }
});

test('runDailyReset stamps overdue quests with their durable resolution time', () => {
  const base = activeState();
  const resetAt = new Date('2026-07-15T10:00:00.000Z').getTime();
  const reset = runDailyReset({
    ...base,
    quests: [
      {
        ...base.quests[0],
        id: 'older-completed-path',
        status: 'complete' as const,
        proofReviewedAt: resetAt - 60_000,
      },
      {
        ...base.quests[0],
        id: 'overdue-path',
        title: 'Recover the missed release gate',
        status: 'pending' as const,
        dueAt: resetAt - 1,
      },
    ],
  }, resetAt);

  assert.equal(reset.quests.find((quest) => quest.id === 'overdue-path')?.proofReviewedAt, resetAt);
});

test('historical multi-quest saves remain intact after normalization', () => {
  const base = activeState();
  const historicalQuests = Array.from({ length: 4 }, (_, index) => ({
    ...base.quests[index % base.quests.length],
    id: `historical-${index + 1}`,
    status: index === 0 ? 'pending' as const : 'complete' as const,
  }));
  const restored = normalizeSavedState({ ...base, quests: historicalQuests });

  assert.equal(restored.quests.length, 4);
  assert.deepEqual(restored.quests.map((quest) => quest.id), historicalQuests.map((quest) => quest.id));
});

test('one-Main-Gate clear, reset, REROLL, and BREAKDOWN mechanics remain valid', () => {
  const base = activeState();
  const oneQuestState = {
    ...base,
    quests: [{ ...base.quests[0], status: 'pending' as const }],
    skills: base.skills.map((skill) =>
      skill.key === 'REROLL' || skill.key === 'BREAKDOWN'
        ? { ...skill, unlocked: true, level: 1, cooldownUntil: null }
        : skill,
    ),
    mp: 100,
  };
  const cleared = completeWithProof(oneQuestState, oneQuestState.quests[0].id);
  const rerolled = useSkill(oneQuestState, 'REROLL', oneQuestState.quests[0].id, 1000);
  const brokenDown = useSkill(oneQuestState, 'BREAKDOWN', oneQuestState.quests[0].id, 1000);
  const resetAt = oneQuestState.quests[0].dueAt + 1;
  const reset = runDailyReset({
    ...oneQuestState,
    quests: [{ ...oneQuestState.quests[0], dueAt: resetAt - 1 }],
  }, resetAt);

  assert.equal(cleared.completedCycles, oneQuestState.completedCycles + 1);
  assert.equal(cleared.dailyStreak, oneQuestState.dailyStreak + 1);
  assert.equal(rerolled.quests.length, 1);
  assert.ok(rerolled.quests[0].id.includes('-reroll-'));
  assert.equal(brokenDown.quests.length, 1);
  assert.ok((brokenDown.quests[0].breakdown?.length ?? 0) > 0);
  assert.equal(reset.quests.length, 1);
  assert.equal(reset.quests[0].status, 'failed');
});

test('REROLL preserves the current quest cycle deadline', () => {
  const state = {
    ...activeState(),
    skills: activeState().skills.map((skill) =>
      skill.key === 'REROLL' ? { ...skill, unlocked: true, level: 1 } : skill,
    ),
  };
  const quest = state.quests[0];
  const rerolled = useSkill(state, 'REROLL', quest.id, 1000);
  const nextQuest = rerolled.quests.find((item) => item.id.startsWith(`${quest.id}-reroll-`));

  assert.ok(nextQuest);
  assert.equal(nextQuest?.dueAt, quest.dueAt);
});

test('daily clear advancement is limited to one clear per 24 hour window', () => {
  const originalNow = Date.now;
  const firstClearAt = new Date('2026-05-17T20:00:00+07:00').getTime();
  Date.now = () => firstClearAt;

  try {
    const base = activeState();
    const firstReady = {
      ...base,
      quests: base.quests.map((quest, index) =>
        index === 0 ? quest : { ...quest, status: 'complete' as const },
      ),
    };
    const firstClear = completeWithProof(firstReady, firstReady.quests[0].id);
    const farmCycle = regenerateQuests(firstClear);
    const farmReady = {
      ...farmCycle,
      quests: farmCycle.quests.map((quest, index) =>
        index === 0 ? quest : { ...quest, status: 'complete' as const },
      ),
    };
    const farmedClear = completeWithProof(farmReady, farmReady.quests[0].id);

    assert.equal(firstClear.completedCycles, 1);
    assert.equal(firstClear.dailyStreak, 1);
    assert.equal(farmedClear.completedCycles, firstClear.completedCycles);
    assert.equal(farmedClear.dailyStreak, firstClear.dailyStreak);

    Date.now = () => firstClearAt + 24 * 60 * 60 * 1000 + 1;
    const nextCycle = regenerateQuests(farmedClear);
    const nextReady = {
      ...nextCycle,
      quests: nextCycle.quests.map((quest, index) =>
        index === 0 ? quest : { ...quest, status: 'complete' as const },
      ),
    };
    const nextClear = completeWithProof(nextReady, nextReady.quests[0].id);

    assert.equal(nextClear.completedCycles, firstClear.completedCycles + 1);
    assert.equal(nextClear.dailyStreak, firstClear.dailyStreak + 1);
  } finally {
    Date.now = originalNow;
  }
});

test('regenerateQuests applies overdue quest penalties before replacing quests', () => {
  const originalNow = Date.now;
  const now = new Date('2026-05-17T20:00:00+07:00').getTime();
  Date.now = () => now;

  try {
    const base = activeState();
    const state = {
      ...base,
      xp: 500,
      quests: base.quests.map((quest) => ({ ...quest, dueAt: now - 1 })),
    };
    const regenerated = regenerateQuests(state);

    assert.equal(regenerated.questCycle, state.questCycle + 1);
    assert.equal(regenerated.lastPenalty?.reason, 'daily_reset');
    assert.equal(regenerated.lastPenalty?.questCount, state.quests.length);
    assert.equal(regenerated.failedQuestCount, state.failedQuestCount + state.quests.length);
    assert.ok(regenerated.xp < state.xp);
    assert.equal(regenerated.quests.every((quest) => quest.status === 'pending'), true);
  } finally {
    Date.now = originalNow;
  }
});

test('latest gate open follows the saved local gate time', () => {
  const gate = { hour: 8, minute: 30 };
  const beforeGate = new Date(2026, 4, 19, 8, 29).getTime();
  const afterGate = new Date(2026, 4, 19, 8, 31).getTime();

  assert.equal(
    getLatestGateOpenAt(beforeGate, gate),
    new Date(2026, 4, 18, 8, 30).getTime(),
  );
  assert.equal(
    getLatestGateOpenAt(afterGate, gate),
    new Date(2026, 4, 19, 8, 30).getTime(),
  );
});

test('next gate open follows the saved local gate time', () => {
  const gate = { hour: 8, minute: 30 };
  const beforeGate = new Date(2026, 4, 19, 8, 29).getTime();
  const afterGate = new Date(2026, 4, 19, 8, 31).getTime();

  assert.equal(
    getNextGateOpenAt(beforeGate, gate),
    new Date(2026, 4, 19, 8, 30).getTime(),
  );
  assert.equal(
    getNextGateOpenAt(afterGate, gate),
    new Date(2026, 4, 20, 8, 30).getTime(),
  );
});

test('completed quest cycles auto-generate only after the next gate open time', () => {
  const gate = { hour: 8, minute: 30 };
  const previousGateOpenAt = new Date(2026, 4, 18, 8, 30).getTime();
  const nextGateOpenAt = new Date(2026, 4, 19, 8, 30).getTime();
  const completed = {
    ...activeState(),
    lastQuestGenAt: previousGateOpenAt,
    quests: activeState().quests.map((quest) => ({ ...quest, status: 'complete' as const })),
  };

  assert.equal(shouldAutoGenerateQuestCycle(completed, gate, nextGateOpenAt - 1), false);
  assert.equal(shouldAutoGenerateQuestCycle(completed, gate, nextGateOpenAt), true);
});

test('gate-open auto generation does not replace pending quests', () => {
  const gate = { hour: 8, minute: 30 };
  const previousGateOpenAt = new Date(2026, 4, 18, 8, 30).getTime();
  const nextGateOpenAt = new Date(2026, 4, 19, 8, 30).getTime();
  const state = {
    ...activeState(),
    lastQuestGenAt: previousGateOpenAt,
  };

  assert.equal(shouldAutoGenerateQuestCycle(state, gate, nextGateOpenAt + 1), false);
});

test('gate-open auto generation runs once per saved gate window', () => {
  const gate = { hour: 8, minute: 30 };
  const gateOpenAt = new Date('2026-05-19T08:30:00+07:00').getTime();
  const state = {
    ...activeState(),
    lastQuestGenAt: gateOpenAt,
    quests: activeState().quests.map((quest) => ({ ...quest, status: 'complete' as const })),
  };

  assert.equal(shouldAutoGenerateQuestCycle(state, gate, gateOpenAt + 60 * 60 * 1000), false);
});

test('TIME_EXTEND closes overdue pending quests instead of rescuing them', () => {
  const now = new Date('2026-05-17T20:00:00+07:00').getTime();
  const base = activeState();
  const state = {
    ...base,
    mp: 100,
    skills: base.skills.map((skill) =>
      skill.key === 'TIME_EXTEND' ? { ...skill, unlocked: true, level: 1 } : skill,
    ),
    quests: [
      { ...base.quests[0], id: 'overdue', dueAt: now - 1 },
      { ...base.quests[0], id: 'future', dueAt: now + 60 * 60 * 1000 },
    ],
  };

  const extended = useSkill(state, 'TIME_EXTEND', undefined, now);

  assert.equal(extended.quests.find((quest) => quest.id === 'overdue')?.status, 'failed');
  assert.equal(extended.quests.find((quest) => quest.id === 'overdue')?.dueAt, now - 1);
  assert.equal(extended.quests.find((quest) => quest.id === 'future')?.dueAt, now + 3 * 60 * 60 * 1000);
  assert.equal(extended.lastPenalty?.reason, 'daily_reset');
});

test('REROLL cannot replace an overdue quest without penalty', () => {
  const now = new Date('2026-05-17T20:00:00+07:00').getTime();
  const base = activeState();
  const state = {
    ...base,
    mp: 100,
    skills: base.skills.map((skill) =>
      skill.key === 'REROLL' ? { ...skill, unlocked: true, level: 1 } : skill,
    ),
    quests: [{ ...base.quests[0], id: 'overdue-reroll', dueAt: now - 1 }],
  };

  const rerolled = useSkill(state, 'REROLL', 'overdue-reroll', now);

  assert.equal(rerolled.quests[0].id, 'overdue-reroll');
  assert.equal(rerolled.quests[0].status, 'failed');
  assert.equal(rerolled.lastPenalty?.reason, 'daily_reset');
});

test('BREAKDOWN cannot change an overdue quest without penalty', () => {
  const now = new Date('2026-05-17T20:00:00+07:00').getTime();
  const base = activeState();
  const state = {
    ...base,
    mp: 100,
    quests: [{ ...base.quests[0], id: 'overdue-breakdown', dueAt: now - 1 }],
  };

  const brokenDown = useSkill(state, 'BREAKDOWN', 'overdue-breakdown', now);

  assert.equal(brokenDown.quests[0].status, 'failed');
  assert.deepEqual(brokenDown.quests[0].breakdown, state.quests[0].breakdown);
  assert.equal(brokenDown.lastPenalty?.reason, 'daily_reset');
});

test('MP recovers deterministically over elapsed time before skill use', () => {
  const now = new Date('2026-05-17T20:00:00+07:00').getTime();
  const base = activeState();
  const state = {
    ...base,
    mp: 5,
    lastTickAt: now - 3 * 60 * 60 * 1000,
    skills: base.skills.map((skill) =>
      skill.key === 'REROLL' ? { ...skill, unlocked: true, level: 1 } : skill,
    ),
  };

  const used = useSkill(state, 'REROLL', state.quests[0].id, now);

  assert.ok(used.mp > state.mp);
  assert.ok(used.skills.find((skill) => skill.key === 'REROLL')?.cooldownUntil);
  assert.equal(used.lastTickAt, now);
});

test('getRecoveredMp exposes the same recovery value used by skill activation', () => {
  const now = new Date('2026-05-17T20:00:00+07:00').getTime();
  const state = {
    ...activeState(),
    mp: 5,
    maxMp: 50,
    lastTickAt: now - 4 * 60 * 60 * 1000,
  };

  assert.equal(getRecoveredMp(state, now), 37);
});

test('getRecoveredStamina recovers daily effort deterministically', () => {
  const now = new Date('2026-05-17T20:00:00+07:00').getTime();
  const state = {
    ...activeState(),
    stamina: 10,
    maxStamina: 60,
    lastTickAt: now - 3 * 60 * 60 * 1000,
  };

  assert.equal(getRecoveredStamina(state, now), 46);
});

test('early progression requires more than two normal quests to reach level 2', () => {
  assert.equal(calculateLevel(220), 1);
  assert.equal(calculateLevel(320), 2);

  const base = withQuestCopies(activeState(), 2);
  const twoQuestState = completeWithProof(completeWithProof(base, base.quests[0].id), base.quests[1].id);

  assert.equal(twoQuestState.level, 1);
});

test('one Main Gate advances starter XP without changing level thresholds', () => {
  const base = activeState();
  const completed = base.quests.reduce((state, quest) => completeWithProof(state, quest.id), base);

  assert.equal(completed.level, 1);
  assert.ok(completed.xp > base.xp);
  assert.equal(completed.pendingAllocation, null);
});

test('System reward skills are passive and cannot be activated without handlers', () => {
  const base = withQuestCopies(activeState(), 2);
  const rewarded = completeWithProof(completeWithProof(base, base.quests[0].id), base.quests[1].id);
  const systemSkill = rewarded.skills.find((skill) => skill.key === 'SYS_SKILL_PROOF_SENSE');

  assert.ok(systemSkill);
  assert.equal(systemSkill?.type, 'passive');
  assert.throws(() => useSkill(rewarded, 'SYS_SKILL_PROOF_SENSE', undefined, Date.now()));
});

test('System reward pools include broader title and passive skill paths', () => {
  assert.ok(titleDropPools.some((pool) => pool.id === 'PLANNING_PATH'));
  assert.ok(titleDropPools.some((pool) => pool.id === 'EXECUTION_PATH'));
  assert.ok(titleDropPools.some((pool) => pool.id === 'PRESENCE_PATH'));
  assert.ok(passiveSkillDropPools.some((pool) => pool.id === 'TACTICAL_MIND'));
  assert.ok(passiveSkillDropPools.some((pool) => pool.id === 'MOMENTUM_STEP'));
  assert.ok(passiveSkillDropPools.some((pool) => pool.id === 'ANCHOR_FIELD'));
});

test('System persona themes are distinct presentation-only alignments', () => {
  const themeKeys = Object.keys(systemThemes);
  assert.deepEqual(themeKeys.sort(), ['MENTOR', 'MONARCH', 'RIVAL', 'TACTICIAN']);
  assert.equal(getSystemTheme(undefined).key, 'TACTICIAN');

  const accents = new Set(themeKeys.map((key) => systemThemes[key as keyof typeof systemThemes].accent));
  const motifs = new Set(themeKeys.map((key) => systemThemes[key as keyof typeof systemThemes].motif));
  const frames = new Set(themeKeys.map((key) => systemThemes[key as keyof typeof systemThemes].frame));
  assert.equal(accents.size, themeKeys.length);
  assert.equal(motifs.size, themeKeys.length);
  assert.equal(frames.size, themeKeys.length);
});
