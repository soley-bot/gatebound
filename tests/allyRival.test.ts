import {
  buildAllyRivalInviteSignal,
  deriveAllyRivalWeeklyReadout,
  getAllyRivalWeekKey,
  normalizeAllyRivalSignal,
} from '../src/allyRival';
import { completeQuest, initializeProfile, type GameState, type QuestCompletionProof } from '../src/system';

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

function acceptedProof(overrides: Partial<QuestCompletionProof> = {}): QuestCompletionProof {
  return {
    decision: 'accepted',
    note: 'Private proof note with teammate@example.com and journal text.',
    quality: 'accepted_strong',
    suggestedNextProof: 'Private next proof detail.',
    reviewSource: 'local_rule',
    hasLocalPhoto: true,
    photoPath: 'file:///private/photo-proof.jpg',
    evidenceItems: [{
      id: 'private-photo',
      type: 'image',
      local_uri: 'file:///private/evidence.jpg',
      uploaded: false,
      local_only: true,
      upload_status: 'local',
      source: 'camera',
      picked_at: 1000,
      file_name: 'private-photo-proof.jpg',
    }],
    ...overrides,
  };
}

function privateState(): GameState {
  const state = initializeProfile({
    name: 'jester@example.com',
    focus: 'private focus: launch a secret product',
    goals: ['secret profile goal', 'private training plan'],
    systemPersona: 'RIVAL',
    baseline: 'intermediate',
    pressureLevel: 'hard',
    dailyMinutes: 60,
    proofStyle: 'mixed',
  });

  return {
    ...state,
    rank: 'C',
    dailyStreak: 4,
    proofStreak: 8,
    completedCycles: 3,
    timezoneOffsetMinutes: -420,
    logs: [
      {
        id: 'chat-like-log',
        type: 'USER' as const,
        text: 'Private chat with friend@example.com',
        timestamp: 1,
      },
    ],
    quests: state.quests.map((quest, index) => ({
      ...quest,
      title: `Private quest title ${index}`,
      description: `Raw quest description ${index} with secret_profile_goal@example.com`,
      verify: `Private verification ${index}`,
      reasoning: `Private reasoning ${index}`,
      proofNote: `Private proof note ${index}`,
      suggestedNextProof: `Private suggested proof ${index}`,
      proofPhotoPath: `file:///camera/private-${index}.jpg`,
      hasLocalPhoto: true,
      status: index === 0 ? 'complete' as const : quest.status,
      proofDecision: index === 0 ? 'accepted' as const : quest.proofDecision,
      proofQuality: index === 0 ? 'accepted_strong' as const : quest.proofQuality,
    })),
  };
}

function completedPrivateState() {
  return completeQuest(privateState(), privateState().quests[0].id, acceptedProof());
}

function assertNoPrivateLeak(value: unknown) {
  const serialized = JSON.stringify(value).toLowerCase();
  [
    'jester@example.com',
    'friend@example.com',
    'secret_profile_goal@example.com',
    'teammate@example.com',
    'secret profile goal',
    'private training plan',
    'private focus',
    'raw quest description',
    'private proof note',
    'journal text',
    'private suggested proof',
    'private verification',
    'private reasoning',
    'private quest title',
    'photo-proof',
    'evidence.jpg',
    'file://',
  ].forEach((needle) => {
    assert.equal(serialized.includes(needle), false);
  });
}

test('ally/rival invite signal is public-only and deterministic', () => {
  const now = new Date('2026-06-03T10:00:00+07:00').getTime();
  const state = completedPrivateState();
  const signal = buildAllyRivalInviteSignal(state, { mode: 'rival', now });
  const repeated = buildAllyRivalInviteSignal(state, { mode: 'rival', now });

  assert.equal(signal.code, repeated.code);
  assert.equal(signal.player.alias, 'Gatebound Candidate');
  assert.equal(signal.player.persona, 'RIVAL');
  assert.equal(signal.weeklyGate.weekKey, 'WEEK-2026-06-01');
  assert.equal(signal.weeklyGate.completedQuests, 1);
  assert.ok(signal.weeklyGate.score > 0);
  assertNoPrivateLeak(signal);
});

test('incoming ally signal normalization drops unsafe fields and email-like aliases', () => {
  const now = new Date('2026-06-03T10:00:00+07:00').getTime();
  const local = buildAllyRivalInviteSignal(completedPrivateState(), { mode: 'ally', now, alias: 'Dara' });
  const incoming = {
    ...local,
    code: 'not-valid',
    player: {
      ...local.player,
      alias: 'peer@example.com',
      equippedTitle: 'Proof Master',
    },
    weeklyGate: {
      ...local.weeklyGate,
      completedQuests: 99,
      proofNote: 'private proof note',
      photoPath: 'file:///photo.jpg',
    },
    profile: { goals: ['secret profile goal'] },
    quests: [{ description: 'raw quest description' }],
    chat: 'friend@example.com',
  };

  const normalized = normalizeAllyRivalSignal(JSON.stringify(incoming));

  assert.ok(normalized);
  assert.equal(normalized?.player.alias, 'Gatebound Candidate');
  assert.equal(normalized?.weeklyGate.completedQuests, local.weeklyGate.totalQuests);
  assert.equal(/^GB-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(normalized?.code ?? ''), true);
  assertNoPrivateLeak(normalized);
});

test('weekly readout compares public progress without exposing goals or proof', () => {
  const now = new Date('2026-06-03T10:00:00+07:00').getTime();
  const self = buildAllyRivalInviteSignal(completedPrivateState(), { mode: 'ally', now, alias: 'Dara' });
  const peer = buildAllyRivalInviteSignal({
    ...completedPrivateState(),
    level: 7,
    proofStreak: 2,
    quests: completedPrivateState().quests.map((quest) => ({ ...quest, status: 'pending' as const })),
  }, { mode: 'ally', now, alias: 'Mika' });

  const readout = deriveAllyRivalWeeklyReadout(self, {
    ...peer,
    chatLog: 'friend@example.com',
    proofNotes: ['private proof note'],
    profile: { goals: ['secret profile goal'] },
  });

  assert.equal(readout.mode, 'ally');
  assert.equal(readout.status, 'self_ahead');
  assert.equal(readout.participants.length, 2);
  assert.equal(readout.sharedProgress.totalQuests, self.weeklyGate.totalQuests + peer.weeklyGate.totalQuests);
  assert.ok(readout.accountabilityLine.includes('Dara'));
  assertNoPrivateLeak(readout);
});

test('ally/rival week key uses local Monday boundary', () => {
  const sundayNightBangkok = new Date('2026-06-07T23:30:00+07:00').getTime();
  const mondayMorningBangkok = new Date('2026-06-08T00:30:00+07:00').getTime();

  assert.equal(getAllyRivalWeekKey(sundayNightBangkok, -420), 'WEEK-2026-06-01');
  assert.equal(getAllyRivalWeekKey(mondayMorningBangkok, -420), 'WEEK-2026-06-08');
});
