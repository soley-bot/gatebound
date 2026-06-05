import type { GameState, Quest } from './systemTypes';

export type ProofDexEntryKey =
  | 'note'
  | 'timer'
  | 'photo'
  | 'screenshot'
  | 'strong_proof'
  | 'recovery_proof'
  | 'boss_proof'
  | 'proof_repair';

export type ProofDexEntry = {
  key: ProofDexEntryKey;
  name: string;
  unlocked: boolean;
  progress: number;
  target: number;
  sourceLabel: string;
  description: string;
  cue: string;
};

type ProofDexState = Pick<GameState, 'quests' | 'logs' | 'bossStreak' | 'recoveryPlan' | 'aiMemory'>;

type ProofDexTemplate = Omit<ProofDexEntry, 'unlocked' | 'progress' | 'target'>;

const PROOF_DEX_TEMPLATES: Record<ProofDexEntryKey, ProofDexTemplate> = {
  note: {
    key: 'note',
    name: 'Proof Note',
    sourceLabel: 'Proof notes',
    description: 'A written completion signal stored on a quest.',
    cue: '[ ARCHIVE SIGNAL ] The System can verify action from a concise field report.',
  },
  timer: {
    key: 'timer',
    name: 'Timer Mark',
    sourceLabel: 'Timer evidence',
    description: 'A duration mark showing time spent inside the gate.',
    cue: '[ TIME LOCK ] Minutes became evidence instead of intention.',
  },
  photo: {
    key: 'photo',
    name: 'Photo Relic',
    sourceLabel: 'Image evidence',
    description: 'A visible proof image attached to the quest record.',
    cue: '[ VISIBLE TRACE ] The result left a capture the System can count.',
  },
  screenshot: {
    key: 'screenshot',
    name: 'Screenshot Seal',
    sourceLabel: 'Screen evidence',
    description: 'A screen capture used when the finished work lives on-device or online.',
    cue: '[ SCREEN SEAL ] Digital output was pinned into the proof archive.',
  },
  strong_proof: {
    key: 'strong_proof',
    name: 'Strong Proof',
    sourceLabel: 'Proof review',
    description: 'An accepted proof result marked clear enough to strengthen memory.',
    cue: '[ CLEAN SIGNAL ] The System accepted the evidence without repair.',
  },
  recovery_proof: {
    key: 'recovery_proof',
    name: 'Recovery Proof',
    sourceLabel: 'Recovery loop',
    description: 'Proof that repaired momentum after a failed or missed gate.',
    cue: '[ MOMENTUM RESTORED ] Failure became a closed loop, not a permanent mark.',
  },
  boss_proof: {
    key: 'boss_proof',
    name: 'Boss Proof',
    sourceLabel: 'Boss gate',
    description: 'Accepted proof attached to a boss difficulty gate.',
    cue: '[ BOSS TRACE ] Pressure produced a recorded clear.',
  },
  proof_repair: {
    key: 'proof_repair',
    name: 'Proof Repair Signal',
    sourceLabel: 'Proof repair',
    description: 'A weak, rejected, or detail-needed review that exposes the next proof gap.',
    cue: '[ REPAIR VECTOR ] The System found the missing signal before reward resolution.',
  },
};

export function buildProofDexEntries(state: ProofDexState): ProofDexEntry[] {
  const quests = state.quests;
  const noteCount = quests.filter(hasProofNote).length;
  const timerCount = quests.filter(hasTimerProof).length;
  const photoCount = quests.filter(hasPhotoProof).length;
  const screenshotCount = quests.filter(hasScreenshotProof).length;
  const strongProofCount = quests.filter(hasStrongProof).length;
  const repairSignalCount = countRepairSignals(state);
  const recovery = getRecoveryProgress(state);
  const bossProofCount = Math.max(
    state.bossStreak,
    quests.filter((quest) => quest.difficulty === 'boss' && quest.status === 'complete' && quest.proofDecision === 'accepted').length,
  );

  return [
    createBinaryEntry('note', noteCount),
    createBinaryEntry('timer', timerCount),
    createBinaryEntry('photo', photoCount),
    createBinaryEntry('screenshot', screenshotCount),
    createBinaryEntry('strong_proof', strongProofCount),
    createProgressEntry('recovery_proof', recovery.progress, recovery.target, recovery.cleared),
    createBinaryEntry('boss_proof', bossProofCount),
    createBinaryEntry('proof_repair', repairSignalCount),
  ];
}

export function getProofDexEntry(state: ProofDexState, key: ProofDexEntryKey): ProofDexEntry {
  return buildProofDexEntries(state).find((entry) => entry.key === key) ?? createBinaryEntry(key, 0);
}

function createBinaryEntry(key: ProofDexEntryKey, count: number): ProofDexEntry {
  return createProgressEntry(key, count > 0 ? 1 : 0, 1, count > 0);
}

function createProgressEntry(
  key: ProofDexEntryKey,
  progress: number,
  target: number,
  forceUnlocked = false,
): ProofDexEntry {
  const safeTarget = Math.max(1, Math.trunc(target));
  const safeProgress = Math.max(0, Math.min(Math.trunc(progress), safeTarget));

  return {
    ...PROOF_DEX_TEMPLATES[key],
    progress: safeProgress,
    target: safeTarget,
    unlocked: forceUnlocked || safeProgress >= safeTarget,
  };
}

function hasProofNote(quest: Quest) {
  return typeof quest.proofNote === 'string' && quest.proofNote.trim().length > 0;
}

function hasTimerProof(quest: Quest) {
  return Number.isFinite(quest.timerSeconds) && Number(quest.timerSeconds) > 0;
}

function hasPhotoProof(quest: Quest) {
  return Boolean(quest.hasLocalPhoto)
    || Boolean(quest.proofPhotoPath?.trim())
    || (quest.proofEvidenceCount ?? 0) > 0
    || (quest.proofEvidenceItems?.length ?? 0) > 0;
}

function hasScreenshotProof(quest: Quest) {
  if (!hasPhotoProof(quest)) return false;

  return hasScreenshotIntent(quest) || getEvidenceText(quest).includes('screenshot') || getEvidenceText(quest).includes('screen-shot');
}

function hasScreenshotIntent(quest: Quest) {
  const source = `${quest.title} ${quest.description} ${quest.verify}`.toLowerCase();
  return /\bscreenshot\b|\bscreen shot\b|\bscreen capture\b/.test(source);
}

function hasStrongProof(quest: Quest) {
  return quest.proofQuality === 'accepted_strong';
}

function countRepairSignals(state: ProofDexState) {
  const questSignals = state.quests.filter((quest) =>
    quest.proofQuality === 'accepted_weak'
    || quest.proofQuality === 'needs_more_detail'
    || quest.proofQuality === 'rejected'
    || quest.proofDecision === 'needs_more_evidence'
    || quest.proofDecision === 'rejected'
    || Boolean(quest.suggestedNextProof?.trim()),
  ).length;
  const memorySignals = state.aiMemory.proofQualityTrend === 'weak'
    || state.aiMemory.failureReasons.includes('proof_rejected')
    ? 1
    : 0;

  return questSignals + memorySignals;
}

function getRecoveryProgress(state: ProofDexState) {
  const cleared = state.logs.some((log) => log.text.includes('RECOVERY LOOP CLEARED'));

  if (cleared) {
    return { progress: 1, target: 1, cleared: true };
  }

  if (!state.recoveryPlan) {
    return { progress: 0, target: 1, cleared: false };
  }

  return {
    progress: state.recoveryPlan.completedQuestIds.length,
    target: state.recoveryPlan.requiredCompletions,
    cleared: false,
  };
}

function getEvidenceText(quest: Quest) {
  const evidenceText = (quest.proofEvidenceItems ?? [])
    .map((item) => `${item.local_uri ?? ''} ${item.storage_path ?? ''} ${item.file_name ?? ''} ${item.mime_type ?? ''}`)
    .join(' ');

  return `${quest.proofPhotoPath ?? ''} ${evidenceText}`.toLowerCase();
}
