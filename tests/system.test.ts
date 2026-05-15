import {
  SkillKey,
  allocateLevelUp,
  completeQuest,
  createEmptyState,
  failQuest,
  initializeProfile,
  initializeProfileWithQuests,
  runDailyReset,
  useSkill,
} from '../src/system';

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

test('completeQuest creates mandatory level-up allocation rewards', () => {
  const state = activeState();
  const completed = completeQuest(state, state.quests[0].id);

  assert.equal(completed.level, 1);
  assert.equal(completed.unallocatedStatPoints, 0);

  const leveled = completeQuest(
    {
      ...state,
      xp: 160,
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

test('level 3 grants a skill point as well as stat points', () => {
  const state = activeState();
  const leveled = completeQuest(
    {
      ...state,
      xp: 360,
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
  assert.equal(allocated.stats.find((stat) => stat.key === 'STR')?.value, 13);
  assert.equal(allocated.stats.find((stat) => stat.key === 'INT')?.value, 18);
  assert.equal(allocated.skills.find((skill) => skill.key === 'REROLL')?.unlocked, true);

  assert.throws(() =>
    allocateLevelUp(state, {
      stats: { STR: 4 },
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

test('runDailyReset fails unfinished quests and applies in-app consequences', () => {
  const state = {
    ...activeState(),
    xp: 500,
    level: 3,
    dailyStreak: 4,
    proofStreak: 2,
  };
  const reset = runDailyReset(state, new Date('2026-05-15T21:00:00.000Z').getTime());

  assert.equal(reset.quests.every((quest) => quest.status === 'failed'), true);
  assert.equal(reset.dailyStreak, 0);
  assert.equal(reset.proofStreak, 0);
  assert.ok(reset.xp < state.xp);
  assert.ok(reset.logs[0].text.includes('DAILY RESET'));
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
});

test('initializeProfileWithQuests accepts AI generated quest payloads', () => {
  const state = initializeProfileWithQuests(
    {
      name: 'Dara',
      focus: 'ship cloud quests',
      goals: ['finish auth'],
    },
    [
      {
        title: 'Cloud Link',
        description: 'Connect the app to the backend.',
        stat_key: 'INT',
        difficulty: 'normal',
        xp_reward: 120,
        stake: 3,
        verification_requirements: ['note', 'timer'],
        ai_reasoning: 'Backend integration is the current bottleneck.',
      },
    ],
  );

  assert.equal(state.scanComplete, true);
  assert.equal(state.quests.length, 1);
  assert.equal(state.quests[0].title, 'Cloud Link');
  assert.equal(state.quests[0].statKey, 'INT');
  assert.equal(state.quests[0].xpReward, 120);
  assert.equal(state.logs[0].text.includes('AI QUEST CYCLE GENERATED'), true);
});
