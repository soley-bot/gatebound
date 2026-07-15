import {
  AWAKENING_QUEST_ID,
  GameState,
  GeneratedQuestInput,
  QuestCompletionProof,
  SkillKey,
  StatKey,
  applyBossGateFlavor,
  applySystemEvolutionFlavor,
  applySystemRewardFlavor,
  completeQuest,
  createAwakeningState,
  createEmptyState,
  createStarterProfile,
  getBossGateFlavorCandidates,
  getBossGateLadder,
  getSystemEvolutionCandidates,
  initializeProfile,
  initializeProfileWithQuests,
  regenerateQuests,
  runDailyReset,
  useSkill,
} from '../src/system';
import {
  canBackupCloudState,
  canImplicitlyBackupCloudState,
  getCloudStateSyncAction,
  shouldRestoreCloudState,
} from '../src/cloudState';
import {
  getLatestGateOpenAt,
  getNextGateOpenAt,
  shouldAutoGenerateQuestCycle,
} from '../src/gateRollover';
import { getAwakeningPhase, getUnlockedTabs } from '../src/awakeningProgression';

const HOUR = 60 * 60 * 1000;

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
};

function test(name: string, fn: () => void) {
  try {
    fn();
    console.log(`PASS ${name}`);
  } catch (error) {
    console.error(`FAIL ${name}`);
    throw error;
  }
}

function activeState() {
  return initializeProfile({
    name: 'Dara',
    focus: 'build Gatebound',
    goals: ['ship AI quests', 'train every day', 'show proof'],
    systemPersona: 'TACTICIAN',
    baseline: 'intermediate',
    pressureLevel: 'standard',
    dailyMinutes: 60,
    proofStyle: 'mixed',
  });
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

function completeAllPending(state: GameState) {
  return state.quests
    .filter((quest) => quest.status === 'pending')
    .reduce((next, quest) => completeWithProof(next, quest.id), state);
}

function statValue(state: GameState, key: StatKey) {
  return state.stats.find((stat) => stat.key === key)?.value ?? 0;
}

function unlockSkills(state: GameState, keys: SkillKey[]) {
  return {
    ...state,
    skills: state.skills.map((skill) =>
      keys.includes(skill.key)
        ? { ...skill, unlocked: true, level: Math.max(1, skill.level) }
        : skill,
    ),
  };
}

function aiQuest(overrides: Partial<GeneratedQuestInput>): GeneratedQuestInput {
  return {
    title: 'System Contract Quest',
    description: 'Complete one concrete action and submit proof.',
    stat_key: 'INT',
    difficulty: 'normal',
    xp_reward: 120,
    stake: 2,
    verification_requirements: ['required note: summarize what changed'],
    ai_reasoning: 'Assigned because the contract needs a real quest.',
    reward_profile: {
      stat_allocation: { INT: 2, SNS: 1 },
      skill_focus: 'BREAKDOWN',
      title_signal: 'contract proof',
      reward_style: 'focus',
      reason: 'Matches the current path.',
    },
    ...overrides,
  };
}

function mechanicsSnapshot(state: GameState) {
  return {
    xp: state.xp,
    level: state.level,
    rank: state.rank,
    hp: state.hp,
    maxHp: state.maxHp,
    mp: state.mp,
    maxMp: state.maxMp,
    stamina: state.stamina,
    maxStamina: state.maxStamina,
    equippedTitleKey: state.equippedTitleKey,
    stats: state.stats.map((stat) => `${stat.key}:${stat.value}`).join('|'),
    questStatuses: state.quests.map((quest) => `${quest.id}:${quest.status}:${quest.difficulty}:${quest.xpReward}:${quest.stake}`).join('|'),
    proofStreak: state.proofStreak,
    dailyStreak: state.dailyStreak,
    completedCycles: state.completedCycles,
    bossStreak: state.bossStreak,
  };
}

test('mechanics e2e: awakening opens the first gate only after accepted proof', () => {
  const state = createAwakeningState(createStarterProfile());
  const denied = completeQuest(state, AWAKENING_QUEST_ID, {
    decision: 'needs_more_evidence',
    note: 'I might do something later.',
    quality: 'needs_more_detail',
    suggestedNextProof: 'Declare one concrete gate.',
    reviewSource: 'local_rule',
  });
  const awakened = completeQuest(state, AWAKENING_QUEST_ID, {
    decision: 'accepted',
    note: 'I want to build Gatebound daily',
    quality: 'accepted_strong',
    suggestedNextProof: 'Keep declaring concrete gates.',
    reviewSource: 'local_rule',
  });

  assert.equal(state.xp, 0);
  assert.equal(denied.xp, 0);
  assert.equal(denied.quests[0].status, 'pending');
  assert.equal(getAwakeningPhase(denied), 'awakening');
  assert.deepEqual(getUnlockedTabs(denied), ['Quests', 'Settings']);
  assert.equal(awakened.profile?.focus, 'build Gatebound daily');
  assert.equal(awakened.profile?.goals[0], 'build Gatebound daily');
  assert.equal(awakened.profile?.name, 'Awakened Candidate');
  assert.equal(awakened.quests[0].status, 'complete');
  assert.ok(awakened.xp > state.xp);
  assert.equal(getAwakeningPhase(awakened), 'candidate');
  assert.deepEqual(getUnlockedTabs(awakened), ['Status', 'Quests', 'Chat', 'Log', 'Settings']);
});

test('mechanics e2e: daily quest cycle clamps AI quests and advances only one clear per window', () => {
  const state = initializeProfileWithQuests(activeState().profile!, [
    aiQuest({ id: 'ai-easy', difficulty: 'easy', xp_reward: 999, stake: 99, stat_key: 'INT' }),
    aiQuest({ id: 'ai-normal-a', difficulty: 'normal', xp_reward: -50, stat_key: 'STR' }),
    aiQuest({ id: 'ai-hard', difficulty: 'hard', xp_reward: 999, stat_key: 'VIT' }),
    aiQuest({ id: 'ai-normal-b', difficulty: 'normal', xp_reward: 500, stat_key: 'SNS' }),
  ]);
  const beforeHp = state.hp;
  const beforeMp = state.mp;
  const beforeStamina = state.stamina;
  const cleared = completeAllPending(state);
  const secondCycle = regenerateQuests(cleared);
  const secondClear = completeAllPending(secondCycle);

  assert.deepEqual(state.quests.map((quest) => quest.xpReward), [70, 80, 240, 140]);
  assert.deepEqual(state.quests.map((quest) => quest.stake), [10, 2, 2, 2]);
  assert.equal(cleared.quests.every((quest) => quest.status === 'complete'), true);
  assert.ok(cleared.xp >= 530);
  assert.ok(cleared.level > state.level);
  assert.ok(cleared.unallocatedStatPoints > 0);
  assert.equal(cleared.hp, Math.min(cleared.maxHp, beforeHp + state.quests.length * 3));
  assert.equal(cleared.mp, beforeMp);
  assert.equal(cleared.stamina, beforeStamina - state.quests.length * 6);
  assert.equal(cleared.proofStreak, state.quests.length);
  assert.equal(cleared.dailyStreak, 1);
  assert.equal(cleared.completedCycles, 1);
  assert.equal(secondClear.dailyStreak, 1);
  assert.equal(secondClear.completedCycles, 1);
});

test('mechanics e2e: proof lifecycle blocks rewards until accepted proof is valid for quest source', () => {
  const state = activeState();
  const questId = state.quests[0].id;
  const needsMore = completeQuest(state, questId, {
    decision: 'needs_more_evidence',
    note: 'Started, but proof is thin.',
    timerSeconds: 600,
    quality: 'needs_more_detail',
    suggestedNextProof: 'Add a visible finish state.',
    reviewSource: 'ai',
  });
  const rejected = completeQuest(state, questId, {
    decision: 'rejected',
    note: 'Different task than requested.',
    quality: 'rejected',
    suggestedNextProof: 'Complete the requested task.',
    reviewSource: 'ai',
  });
  const localAccepted = completeQuest(state, questId, acceptedProof({
    quality: 'accepted_weak',
    note: 'Finished the concrete task.',
    timerSeconds: 1200,
  }));
  const remoteQuestId = '11111111-1111-4111-8111-111111111111';
  const remoteState = {
    ...state,
    quests: [{ ...state.quests[0], id: remoteQuestId }],
  };
  const remoteMissingProof = completeQuest(remoteState, remoteQuestId, {
    decision: 'accepted',
    note: 'AI accepted, but no durable proof submission returned.',
    quality: 'accepted_strong',
    reviewSource: 'ai',
  });
  const remoteAccepted = completeQuest(remoteState, remoteQuestId, {
    decision: 'accepted',
    note: 'AI accepted with linked proof submission.',
    quality: 'accepted_strong',
    reviewSource: 'ai',
    proofSubmissionId: '22222222-2222-4222-8222-222222222222',
    attemptNumber: 2,
  });

  assert.equal(needsMore.quests[0].status, 'pending');
  assert.equal(needsMore.quests[0].proofDecision, 'needs_more_evidence');
  assert.equal(needsMore.xp, state.xp);
  assert.equal(rejected.quests[0].status, 'pending');
  assert.equal(rejected.quests[0].proofDecision, 'rejected');
  assert.equal(rejected.xp, state.xp);
  assert.equal(localAccepted.quests[0].status, 'complete');
  assert.equal(localAccepted.quests[0].proofSource, 'local_rule');
  assert.equal(localAccepted.quests[0].proofQuality, 'accepted_weak');
  assert.equal(localAccepted.quests[0].timerSeconds, 1200);
  assert.ok(localAccepted.xp > state.xp);
  assert.equal(remoteMissingProof.quests[0].status, 'pending');
  assert.equal(remoteMissingProof.quests[0].proofDecision, 'needs_more_evidence');
  assert.equal(remoteAccepted.quests[0].status, 'complete');
  assert.equal(remoteAccepted.quests[0].proofSubmissionId, '22222222-2222-4222-8222-222222222222');
  assert.equal(remoteAccepted.quests[0].proofAttemptCount, 2);
});

test('mechanics e2e: skills and reset penalties remain deterministic across a chained run', () => {
  const startAt = 1_800_000_000_000;
  const base = unlockSkills({
    ...activeState(),
    mp: 100,
    lastTickAt: startAt,
    bossStreak: 2,
    quests: [
      ...activeState().quests.map((quest, index) => ({ ...quest, dueAt: startAt + 8 * HOUR, stake: index === 0 ? 3 : quest.stake })),
      {
        ...activeState().quests[0],
        id: 'historical-pending-gate',
        title: 'Historical Pending Gate',
        dueAt: startAt + 8 * HOUR,
        status: 'pending' as const,
        proofDecision: 'not_submitted' as const,
      },
      {
        ...activeState().quests[0],
        id: 'contract-boss',
        title: 'Contract Boss Gate',
        difficulty: 'boss' as const,
        xpReward: 300,
        stake: 5,
        dueAt: startAt + 8 * HOUR,
        status: 'pending' as const,
        proofDecision: 'not_submitted' as const,
      },
    ],
  }, ['SHIELD', 'OVERDRIVE', 'TIME_EXTEND', 'BREAKDOWN']);
  const originalDueAt = base.quests[0].dueAt;
  const afterBreakdown = useSkill(base, 'BREAKDOWN', base.quests[0].id, startAt);
  const afterShield = useSkill(afterBreakdown, 'SHIELD', undefined, startAt + 1);
  const afterOverdrive = useSkill(afterShield, 'OVERDRIVE', undefined, startAt + 2);
  const afterExtend = useSkill(afterOverdrive, 'TIME_EXTEND', undefined, startAt + 3);
  const beforeCompleteXp = afterExtend.xp;
  const completed = completeWithProof(afterExtend, afterExtend.quests[0].id);
  const overdue = {
    ...completed,
    quests: completed.quests.map((quest) =>
      quest.status === 'pending' ? { ...quest, dueAt: startAt - HOUR } : quest,
    ),
  };
  const reset = runDailyReset(overdue, startAt + 12 * HOUR);

  assert.ok((afterBreakdown.quests[0].breakdown?.length ?? 0) >= 3);
  assert.equal(afterShield.activeEffects.shieldCharges, 1);
  assert.equal(afterOverdrive.activeEffects.overdriveCharges, 1);
  assert.equal(afterExtend.quests.every((quest) => quest.status !== 'pending' || quest.dueAt === originalDueAt + 2 * HOUR), true);
  assert.equal(afterExtend.mp, 5);
  assert.ok(completed.xp > beforeCompleteXp + afterExtend.quests[0].xpReward);
  assert.equal(completed.activeEffects.overdriveCharges, 0);
  assert.equal(reset.activeEffects.shieldCharges, 0);
  assert.ok(reset.lastPenalty);
  assert.ok(reset.lastPenalty!.questCount >= 1);
  assert.ok(reset.lastPenalty!.xpLost > 0);
  assert.equal(reset.bossStreak, 0);
  assert.equal(reset.failedQuestCount, completed.failedQuestCount + reset.lastPenalty!.questCount);
  assert.equal(reset.recoveryPlan?.reason, 'daily_reset');
  assert.ok((reset.recoveryPlan?.failedQuestIds.length ?? 0) >= 1);
  assert.ok((reset.recoveryPlan?.requiredCompletions ?? 0) >= 1);
  assert.ok(statValue(reset, 'VIT') <= statValue(completed, 'VIT'));
});

test('mechanics e2e: gate rollover waits for saved gate time and anchors regenerated deadlines', () => {
  const schedule = { hour: 20, minute: 30 };
  const now = new Date(2026, 4, 26, 21, 0, 0, 0).getTime();
  const latestGateOpenAt = getLatestGateOpenAt(now, schedule);
  const nextGateOpenAt = getNextGateOpenAt(now, schedule);
  const state = {
    ...activeState(),
    lastQuestGenAt: latestGateOpenAt - HOUR,
  };
  const completed = completeAllPending(state);
  const regenerated = regenerateQuests(completed, latestGateOpenAt);

  assert.equal(shouldAutoGenerateQuestCycle(state, schedule, now), false);
  assert.equal(shouldAutoGenerateQuestCycle(completed, schedule, now), true);
  assert.equal(nextGateOpenAt, latestGateOpenAt + 24 * HOUR);
  assert.equal(regenerated.lastQuestGenAt, latestGateOpenAt);
  assert.equal(regenerated.quests.every((quest) => quest.status === 'pending'), true);
  assert.equal(regenerated.quests.every((quest) => quest.dueAt === latestGateOpenAt + 60 * 60 * 1000), true);
  assert.equal(shouldAutoGenerateQuestCycle(regenerated, schedule, now), false);
});

test('mechanics e2e: cloud remains a supporting backup and conflict policy layer', () => {
  const empty = createEmptyState();
  const local = activeState();
  const cloudSame = { ...local };
  const cloudAdvanced = completeWithProof(local, local.quests[0].id);

  assert.equal(canBackupCloudState(empty), false);
  assert.equal(canBackupCloudState(local), true);
  assert.equal(canImplicitlyBackupCloudState(local, 'allow'), true);
  assert.equal(canImplicitlyBackupCloudState(local, 'block_after_keep_local'), false);
  assert.equal(shouldRestoreCloudState(empty, cloudSame), true);
  assert.equal(getCloudStateSyncAction(local, null), 'adopt_local');
  assert.equal(getCloudStateSyncAction(local, cloudSame), 'none');
  assert.equal(getCloudStateSyncAction(local, cloudAdvanced), 'prompt');
  assert.equal(getCloudStateSyncAction(cloudAdvanced, local), 'prompt');
});

test('mechanics e2e: AI and System flavor can change presentation but not mechanics', () => {
  const start = {
    ...activeState(),
    xp: 700,
    level: 3,
    proofStreak: 2,
  };
  const completed = completeWithProof(start, start.quests[0].id);
  const reward = completed.titles.find((title) => title.key === 'SYS_TITLE_FIRST_PROOF');
  const classCandidate = getSystemEvolutionCandidates(start, completed).find((candidate) => candidate.kind === 'class');
  const flavoredReward = applySystemRewardFlavor(completed, {
    kind: 'title',
    key: reward?.key ?? 'SYS_TITLE_FIRST_PROOF',
    name: 'FIRST GATE WITNESS',
    icon: 'diamond',
    desc: 'The System named the proof signal.',
    effect: 'Flavor only. No extra stats or XP.',
    xp: 9999,
  } as any);
  const evolved = applySystemEvolutionFlavor(flavoredReward, {
    kind: 'class',
    key: classCandidate?.key ?? 'SYS_CLASS_FOUNDATION',
    name: 'GATE BUILDER',
    icon: 'diamond',
    desc: 'A class path formed from repeated proof.',
    effect: 'Flavor only. No mechanic change.',
    branch: 'Foundation Gate Path',
    level: 99,
  } as any);
  const bossSource = regenerateQuests({ ...evolved, questCycle: 6 });
  const bossQuest = bossSource.quests.find((quest) => quest.difficulty === 'boss');
  const bossCandidates = getBossGateFlavorCandidates(evolved, bossSource);
  const bossLadderBeforeFlavor = getBossGateLadder(bossSource);
  const bossFlavored = applyBossGateFlavor(bossSource, {
    key: bossQuest?.id ?? '',
    title: 'First Gate: Proof Breaker',
    description: 'Face one focused work block and return with proof.',
    verify: 'Submit note, timer, and proof.',
    reasoning: 'The gate formed from repeated daily clears.',
    xpReward: 9999,
    stake: 99,
    difficulty: 'easy',
  } as any);
  const flavoredBossQuest = bossFlavored.quests.find((quest) => quest.id === bossQuest?.id);
  const bossLadderAfterFlavor = getBossGateLadder(bossFlavored);

  assert.ok(reward);
  assert.ok(classCandidate);
  assert.ok(bossQuest);
  assert.equal(bossCandidates.length, 1);
  assert.equal(flavoredReward.titles.find((title) => title.key === reward?.key)?.name, 'FIRST GATE WITNESS');
  assert.equal(evolved.systemProtocol.playerClass, 'GATE BUILDER');
  assert.equal(evolved.systemProtocol.currentArc, 'Foundation Gate Path');
  assert.equal(flavoredBossQuest?.title, 'First Gate: Proof Breaker');
  assert.equal(flavoredBossQuest?.xpReward, bossQuest?.xpReward);
  assert.equal(flavoredBossQuest?.stake, bossQuest?.stake);
  assert.equal(flavoredBossQuest?.difficulty, 'boss');
  assert.equal(bossLadderBeforeFlavor.phase, 'active');
  assert.equal(bossLadderAfterFlavor.phase, 'active');
  assert.equal(bossLadderAfterFlavor.activeBossQuestId, bossLadderBeforeFlavor.activeBossQuestId);
  assert.equal(bossLadderAfterFlavor.cyclesUntilBoss, bossLadderBeforeFlavor.cyclesUntilBoss);
  assert.deepEqual(mechanicsSnapshot(flavoredReward), mechanicsSnapshot(completed));
  assert.equal(evolved.xp, completed.xp);
  assert.equal(evolved.level, completed.level);
  assert.equal(evolved.rank, completed.rank);
  assert.deepEqual(evolved.stats.map((stat) => stat.value), completed.stats.map((stat) => stat.value));
});
