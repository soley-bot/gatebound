import { getGateTrialSignal } from '../src/gateTrials';
import { getPrimarySystemEnemy, getSystemEnemies } from '../src/systemEnemies';
import { initializeProfile, type GameState } from '../src/system';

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

function activeState() {
  return initializeProfile({
    name: 'Dara',
    focus: 'ship Gatebound',
    goals: ['finish trial layer', 'train daily', 'show proof'],
    systemPersona: 'TACTICIAN',
    baseline: 'intermediate',
    pressureLevel: 'standard',
    dailyMinutes: 60,
    proofStyle: 'mixed',
  });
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

test('gate trial builds a deterministic five-day arc from GameState fields', () => {
  const state: GameState = {
    ...activeState(),
    questCycle: 8,
    aiMemory: {
      ...activeState().aiMemory,
      weakestStat: 'VIT',
      proofQualityTrend: 'steady',
      blockers: ['scope creep after work'],
    },
    quests: activeState().quests.map((quest, index) => {
      if (index === 0) {
        return { ...quest, status: 'complete' as const, proofDecision: 'accepted' as const };
      }
      if (index === 1) {
        return { ...quest, status: 'failed' as const, proofDecision: 'rejected' as const };
      }
      if (index === 2) {
        return { ...quest, id: 'boss-quest', title: 'Deep Work Gate', difficulty: 'boss' as const, status: 'pending' as const };
      }
      return quest;
    }),
  };
  const signal = getGateTrialSignal(state);
  const repeated = getGateTrialSignal(JSON.parse(JSON.stringify(state)) as GameState);

  assert.equal(signal.dayCount, 5);
  assert.equal(signal.currentDay, 3);
  assert.equal(signal.currentDayLabel, 'DAY 3/5');
  assert.equal(signal.objectiveLabels.length, 5);
  assert.equal(signal.objectiveLabels[2].label, 'Deep Work Gate');
  assert.equal(signal.finalBoss.active, true);
  assert.equal(signal.finalBoss.questId, 'boss-quest');
  assert.equal(signal.progress.completed, 1);
  assert.equal(signal.progress.acceptedProof, 1);
  assert.equal(signal.progress.failed, 1);
  assert.equal(signal.status, 'boss_active');
  assert.deepEqual(repeated, signal);
});

test('gate trial output does not depend on clock or private proof text', () => {
  const originalNow = Date.now;
  const state = {
    ...activeState(),
    questCycle: 4,
    quests: activeState().quests.map((quest, index) =>
      index === 0
        ? { ...quest, proofNote: 'private note that must not steer trial readout' }
        : quest,
    ),
  };

  try {
    Date.now = () => 1000;
    const early = getGateTrialSignal(state);
    Date.now = () => 999999;
    const late = getGateTrialSignal({
      ...state,
      quests: state.quests.map((quest) => ({ ...quest, proofNote: 'different private text' })),
    });

    assert.deepEqual(late, early);
  } finally {
    Date.now = originalNow;
  }
});

test('system enemies rank boss reset scope proof repeat and weak-stat signals deterministically', () => {
  const base = activeState();
  const state: GameState = {
    ...base,
    failedQuestCount: 4,
    bossStreak: 0,
    lastPenalty: {
      questCount: 2,
      xpLost: 40,
      statLosses: [{ key: 'VIT', amount: 1 }],
      reason: 'daily_reset',
      at: 123,
    },
    aiMemory: {
      ...base.aiMemory,
      repeatedFailures: ['VIT'],
      weakestStat: 'VIT',
      avoidedQuestStats: ['VIT'],
      failureReasons: ['missed_reset', 'quest_too_large', 'boss_gate'],
      proofQualityTrend: 'weak',
      blockers: ['evening energy crash'],
    },
    quests: base.quests.map((quest, index) =>
      index === 0
        ? {
            ...quest,
            id: 'failed-boss',
            title: 'Pressure Gate',
            statKey: 'VIT' as const,
            difficulty: 'boss' as const,
            stake: 6,
            status: 'failed' as const,
            proofDecision: 'rejected' as const,
          }
        : quest,
    ),
  };
  const enemies = getSystemEnemies(state);

  assert.equal(enemies[0].source, 'boss_failure');
  assert.equal(enemies[0].name, 'Boss Echo');
  assert.ok(enemies.some((enemy) => enemy.source === 'missed_reset'));
  assert.ok(enemies.some((enemy) => enemy.source === 'quest_too_large'));
  assert.ok(enemies.some((enemy) => enemy.source === 'proof_trend'));
  assert.ok(enemies.some((enemy) => enemy.source === 'repeated_failure'));
  assert.ok(enemies.some((enemy) => enemy.source === 'weak_stat'));
  assert.deepEqual(getSystemEnemies(JSON.parse(JSON.stringify(state)) as GameState), enemies);
});

test('primary system enemy ignores narrative/private fields when mechanics are unchanged', () => {
  const base = activeState();
  const state: GameState = {
    ...base,
    failedQuestCount: 2,
    aiMemory: {
      ...base.aiMemory,
      repeatedFailures: ['SNS'],
      weakestStat: 'SNS',
      proofQualityTrend: 'weak',
      blockers: ['unclear proof'],
    },
  };
  const changedNarrative: GameState = {
    ...state,
    profile: state.profile ? { ...state.profile, goals: ['private changed goal'] } : state.profile,
    logs: [{ id: 'log-1', type: 'AI', text: 'different flavor text', timestamp: 999 }],
    quests: state.quests.map((quest) => ({ ...quest, proofNote: 'changed proof text' })),
  };

  assert.deepEqual(getPrimarySystemEnemy(changedNarrative), getPrimarySystemEnemy(state));
});
