import type { GameState, Quest, RecoveryPlan } from '../src/systemTypes';
import { recommendFocusMission } from '../src/focusMissions';
import { getReadinessLine } from '../src/readinessLine';
import { getStreakProtectionReadout } from '../src/streakProtection';

const HOUR = 60 * 60 * 1000;
const NOW = Date.UTC(2026, 0, 1, 8, 0, 0);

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

function quest(overrides: Partial<Quest>): Quest {
  return {
    id: 'quest',
    title: 'Draft proof plan',
    description: 'Complete one focused action.',
    statKey: 'INT',
    xpReward: 120,
    stake: 2,
    verify: 'Write a proof note.',
    penalty: 'XP loss and streak interruption.',
    reasoning: 'Focus support.',
    status: 'pending',
    difficulty: 'normal',
    dueAt: NOW + 8 * HOUR,
    proofDecision: 'not_submitted',
    ...overrides,
  };
}

function recoveryPlan(overrides: Partial<RecoveryPlan> = {}): RecoveryPlan {
  return {
    id: 'recovery-test',
    reason: 'quest_failed',
    createdAt: NOW - HOUR,
    failedQuestIds: ['failed-quest'],
    failedQuestTitles: ['Failed Quest'],
    focusStats: ['INT'],
    severity: 'standard',
    requiredCompletions: 1,
    completedQuestIds: [],
    suggestedSkillKeys: ['BREAKDOWN'],
    nextAction: 'Complete one accepted-proof quest to clear recovery.',
    steps: ['Pick a smaller action.', 'Complete accepted proof.'],
    ...overrides,
  };
}

function board(overrides: Partial<GameState> = {}): Pick<GameState,
  'activeEffects' |
  'dailyStreak' |
  'failedQuestCount' |
  'lastPenalty' |
  'maxStamina' |
  'proofStreak' |
  'quests' |
  'recoveryPlan' |
  'stamina'
> {
  return {
    activeEffects: { shieldCharges: 0, overdriveCharges: 0 },
    dailyStreak: 0,
    failedQuestCount: 0,
    lastPenalty: null,
    maxStamina: 100,
    proofStreak: 0,
    quests: [],
    recoveryPlan: null,
    stamina: 100,
    ...overrides,
  };
}

test('recommendFocusMission chooses the highest pressure pending proof quest and shortens the lock-in', () => {
  const result = recommendFocusMission(board({
    stamina: 18,
    quests: [
      quest({ id: 'later-easy', title: 'Later Easy', difficulty: 'easy', dueAt: NOW + 10 * HOUR }),
      quest({
        id: 'urgent-hard',
        title: 'Publish clip',
        description: 'Finish the clip draft.',
        difficulty: 'hard',
        stake: 5,
        dueAt: NOW + 70 * 60 * 1000,
        verify: 'Submit a note, timer minutes, and screenshot proof.',
        proofDecision: 'needs_more_evidence',
      }),
      quest({ id: 'done', title: 'Done', status: 'complete', dueAt: NOW + HOUR }),
    ],
  }), NOW);

  assert.equal(result.status, 'ready');
  assert.equal(result.quest?.id, 'urgent-hard');
  assert.equal(result.urgency, 'high');
  assert.equal(result.lockInMinutes, 25);
  assert.deepEqual(result.proofNeeds, ['note', 'timer', 'photo']);
  assert.ok(result.reasonCodes.includes('deadline-high'));
  assert.ok(result.reasonCodes.includes('proof-retry'));
});

test('recommendFocusMission reports blocked when every pending quest exceeds current stamina', () => {
  const result = recommendFocusMission(board({
    stamina: 3,
    quests: [quest({ id: 'boss', difficulty: 'boss', stake: 8, dueAt: NOW + HOUR })],
  }), NOW);

  assert.equal(result.status, 'blocked');
  assert.equal(result.quest?.id, 'boss');
  assert.equal(result.lockInMinutes, 10);
  assert.ok(result.reasonCodes.includes('low-stamina'));
});

test('getStreakProtectionReadout distinguishes available earned and spent-like seal states without mutation', () => {
  const original = board({
    activeEffects: { shieldCharges: 1, overdriveCharges: 0 },
    dailyStreak: 4,
    proofStreak: 6,
  });

  const available = getStreakProtectionReadout(original);
  assert.equal(available.status, 'available');
  assert.equal(available.protectsNextFailure, true);
  assert.deepEqual(original.activeEffects, { shieldCharges: 1, overdriveCharges: 0 });

  const earned = getStreakProtectionReadout(board({ dailyStreak: 3, proofStreak: 5 }));
  assert.equal(earned.status, 'earned');
  assert.equal(earned.protectsNextFailure, false);
  assert.deepEqual(earned.earnedBy, ['daily_streak', 'proof_streak']);

  const spent = getStreakProtectionReadout(board({
    failedQuestCount: 2,
    lastPenalty: {
      questCount: 1,
      xpLost: 40,
      statLosses: [{ key: 'INT', amount: 1 }],
      reason: 'quest_failed',
      at: NOW,
    },
    recoveryPlan: recoveryPlan(),
    quests: [quest({ id: 'failed-quest', status: 'failed', proofDecision: 'rejected' })],
  }));
  assert.equal(spent.status, 'spent');
  assert.equal(spent.protectsNextFailure, false);
});

test('getReadinessLine escalates safe pressure critical and recovery board states', () => {
  const safe = getReadinessLine(board({
    stamina: 85,
    quests: [quest({ id: 'safe', dueAt: NOW + 9 * HOUR })],
  }), NOW);
  assert.equal(safe.status, 'safe');

  const pressure = getReadinessLine(board({
    stamina: 22,
    quests: [quest({ id: 'soon', dueAt: NOW + 2 * HOUR })],
  }), NOW);
  assert.equal(pressure.status, 'pressure');
  assert.equal(pressure.priorityQuestId, 'soon');
  assert.ok(pressure.reasonCodes.includes('deadline-pressure'));
  assert.ok(pressure.reasonCodes.includes('stamina-low'));

  const critical = getReadinessLine(board({
    stamina: 12,
    quests: [quest({ id: 'late', dueAt: NOW - 5 * 60 * 1000 })],
  }), NOW);
  assert.equal(critical.status, 'critical');
  assert.equal(critical.priorityQuestId, 'late');
  assert.ok(critical.reasonCodes.includes('overdue'));

  const recovery = getReadinessLine(board({
    recoveryPlan: recoveryPlan({ severity: 'critical' }),
    quests: [quest({ id: 'failed-quest', status: 'failed', proofDecision: 'rejected' })],
  }), NOW);
  assert.equal(recovery.status, 'recovery');
  assert.ok(recovery.reasonCodes.includes('recovery-plan'));
});
