import {
  completeQuest,
  failQuest,
  initializeProfile,
  recordProofReview,
  type GameState,
  type QuestCompletionProof,
} from '../src/system';
import { buildProofDexEntries, getProofDexEntry, type ProofDexEntry } from '../src/proofDex';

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
    focus: 'build The System',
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
    note: 'Private proof note should never be copied into the dex.',
    quality: 'accepted_strong',
    reviewSource: 'local_rule',
    ...overrides,
  };
}

function byKey(state: GameState) {
  return Object.fromEntries(buildProofDexEntries(state).map((entry) => [entry.key, entry])) as Record<string, ProofDexEntry>;
}

function assertUnlocked(entry: ProofDexEntry) {
  assert.equal(entry.unlocked, true);
  assert.equal(entry.progress, entry.target);
  assert.ok(entry.sourceLabel.length > 0);
  assert.ok(entry.description.length > 0);
  assert.ok(entry.cue.length > 0);
}

test('proof dex unlocks note timer photo screenshot and strong proof from stored quest evidence', () => {
  const base = activeState();
  const questId = base.quests[0].id;
  const state = {
    ...base,
    quests: base.quests.map((quest) =>
      quest.id === questId
        ? { ...quest, verify: 'Submit a proof note, timer record, and screenshot of the finished state.' }
        : quest,
    ),
  };
  const completed = completeQuest(state, questId, acceptedProof({
    timerSeconds: 1500,
    hasLocalPhoto: true,
    evidenceItems: [{
      id: 'evidence-screenshot',
      type: 'image',
      local_uri: 'file:///proofs/focus-screenshot.png',
      uploaded: false,
      local_only: true,
      upload_status: 'local',
      source: 'library',
      picked_at: 1000,
      file_name: 'focus-screenshot.png',
      mime_type: 'image/png',
    }],
  }));
  const entries = byKey(completed);
  const serialized = JSON.stringify(buildProofDexEntries(completed));

  assertUnlocked(entries.note);
  assertUnlocked(entries.timer);
  assertUnlocked(entries.photo);
  assertUnlocked(entries.screenshot);
  assertUnlocked(entries.strong_proof);
  assert.equal(serialized.includes('Private proof note'), false);
});

test('proof dex records repair and recovery signals without depending on AI text', () => {
  const base = activeState();
  const reviewed = recordProofReview(base, base.quests[0].id, {
    decision: 'needs_more_evidence',
    note: 'Private weak proof note should stay out of the dex.',
    quality: 'needs_more_detail',
    suggestedNextProof: 'AI text should not be required or copied.',
    reviewSource: 'ai',
  });
  const repair = getProofDexEntry(reviewed, 'proof_repair');

  assertUnlocked(repair);
  assert.equal(JSON.stringify(buildProofDexEntries(reviewed)).includes('AI text should not'), false);

  const recoveryState = {
    ...base,
    quests: [
      base.quests[0],
      { ...base.quests[0], id: `${base.quests[0].id}-recovery` },
    ],
  };
  const failed = failQuest(recoveryState, recoveryState.quests[0].id);
  const recovered = completeQuest(failed, failed.quests[1].id, acceptedProof({
    note: 'Private recovery proof note should stay out of the dex.',
  }));
  const recovery = getProofDexEntry(recovered, 'recovery_proof');

  assertUnlocked(recovery);
  assert.equal(JSON.stringify(buildProofDexEntries(recovered)).includes('Private recovery proof'), false);
});

test('proof dex unlocks boss proof from completed boss gate evidence', () => {
  const base = activeState();
  const questId = base.quests[0].id;
  const bossState = {
    ...base,
    quests: base.quests.map((quest) =>
      quest.id === questId
        ? { ...quest, difficulty: 'boss' as const, stake: 5, xpReward: 320 }
        : quest,
    ),
  };
  const completed = completeQuest(bossState, questId, acceptedProof());
  const bossProof = getProofDexEntry(completed, 'boss_proof');

  assertUnlocked(bossProof);
  assert.equal(bossProof.sourceLabel, 'Boss gate');
});
