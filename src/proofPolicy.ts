import type {
  ProofDecision,
  ProofMode,
  ProofReviewMode,
  ProofStyle,
  ProofType,
  QuestDifficulty,
  QuestProofPolicy,
  StoredProofQuality,
} from './systemTypes';

const proofModes: ProofMode[] = ['declaration', 'self_check', 'note', 'timer', 'photo', 'screenshot', 'mixed'];
const reviewModes: ProofReviewMode[] = ['auto_accept', 'coach', 'strict'];

type PolicyFallback = {
  title?: unknown;
  verificationRequirements?: unknown;
  difficulty?: unknown;
  proofStyle?: ProofStyle;
};

export type ProofPolicyEvidence = {
  note?: string;
  timerSeconds?: number;
  recordedTimerSeconds?: number;
  hasAttachment?: boolean;
};

export type ProofFormModel = {
  canSubmit: boolean;
  missingRequired: string[];
  noteRequired: boolean;
  showNote: boolean;
  showTimer: boolean;
  showManualTimer: boolean;
  showRecordedTimer: boolean;
  showAttachments: boolean;
  attachmentsPrimary: boolean;
  canAddOptionalAttachment: boolean;
  primaryActionLabel: string;
};

export type LocalProofReview = {
  decision: Exclude<ProofDecision, 'not_submitted' | 'rejected'>;
  quality: Extract<StoredProofQuality, 'accepted_strong' | 'accepted_weak' | 'needs_more_detail'>;
  reasoning: string;
  suggestedNextProof: string;
  missingRequired: string[];
};

export function normalizeQuestProofPolicy(input: unknown, fallback: PolicyFallback = {}): QuestProofPolicy {
  const value = asRecord(input);
  const mode = isProofMode(value.mode) ? value.mode : inferLegacyMode(fallback);

  if (mode === 'declaration') {
    return {
      mode,
      noteRequired: true,
      attachmentRequired: false,
      timerRequired: false,
      reviewMode: 'auto_accept',
    };
  }

  if (mode === 'self_check') {
    return {
      mode,
      noteRequired: false,
      attachmentRequired: false,
      timerRequired: false,
      reviewMode: 'auto_accept',
    };
  }

  const defaults = getModeDefaults(mode, fallback);
  const reviewMode = isReviewMode(value.reviewMode ?? value.review_mode)
    ? (value.reviewMode ?? value.review_mode) as ProofReviewMode
    : fallback.difficulty === 'boss'
    ? 'strict'
    : defaults.reviewMode;

  return {
    mode,
    noteRequired: booleanValue(value.noteRequired ?? value.note_required, defaults.noteRequired),
    attachmentRequired: booleanValue(value.attachmentRequired ?? value.attachment_required, defaults.attachmentRequired),
    timerRequired: booleanValue(value.timerRequired ?? value.timer_required, defaults.timerRequired),
    reviewMode,
  };
}

export function createQuestProofPolicy(
  proofTypes: readonly ProofType[],
  difficulty: QuestDifficulty,
): QuestProofPolicy {
  const unique = [...new Set(proofTypes.filter(isProofType))];
  const strict = difficulty === 'boss';
  const primary = unique[0] ?? 'note';
  const mode = strict && unique.length > 1 ? 'mixed' : primary;

  return {
    mode,
    noteRequired: strict ? unique.length === 0 || unique.includes('note') : primary === 'note',
    attachmentRequired: strict
      ? unique.includes('photo') || unique.includes('screenshot')
      : primary === 'photo' || primary === 'screenshot',
    timerRequired: strict ? unique.includes('timer') : primary === 'timer',
    reviewMode: strict ? 'strict' : 'coach',
  };
}

export function buildProofFormModel(
  policyInput: QuestProofPolicy | undefined,
  evidence: ProofPolicyEvidence,
): ProofFormModel {
  const policy = normalizeQuestProofPolicy(policyInput);
  const notePresent = Boolean(evidence.note?.trim());
  const recordedTimerSeconds = positiveSeconds(evidence.recordedTimerSeconds);
  const manualTimerSeconds = positiveSeconds(evidence.timerSeconds);
  const timerPresent = recordedTimerSeconds > 0 || manualTimerSeconds > 0;
  const hasAttachment = Boolean(evidence.hasAttachment);
  const missingRequired: string[] = [];

  if (policy.noteRequired && !notePresent) missingRequired.push('Add the required proof note.');
  if (policy.timerRequired && !timerPresent) missingRequired.push('Record the required time.');
  if (policy.attachmentRequired && !hasAttachment) missingRequired.push('Add the required screenshot or photo.');

  const isAttachmentMode = policy.mode === 'photo' || policy.mode === 'screenshot';
  const showTimer = policy.mode === 'timer' || policy.timerRequired;
  const showAttachments = isAttachmentMode || policy.attachmentRequired;
  const showNote = policy.mode === 'declaration'
    || policy.mode === 'note'
    || policy.mode === 'timer'
    || policy.mode === 'photo'
    || policy.mode === 'screenshot'
    || (policy.mode === 'mixed' && policy.noteRequired);

  return {
    canSubmit: missingRequired.length === 0,
    missingRequired,
    noteRequired: policy.noteRequired,
    showNote,
    showTimer,
    showManualTimer: showTimer && recordedTimerSeconds === 0 && policy.timerRequired,
    showRecordedTimer: showTimer && recordedTimerSeconds > 0,
    showAttachments,
    attachmentsPrimary: isAttachmentMode,
    canAddOptionalAttachment: !showAttachments && policy.mode !== 'declaration' && policy.mode !== 'self_check',
    primaryActionLabel: policy.mode === 'declaration'
      ? 'DECLARE MY GATE'
      : policy.mode === 'self_check'
      ? 'CONFIRM COMPLETE'
      : 'SUBMIT PROOF',
  };
}

export function reviewProofLocally(
  policyInput: QuestProofPolicy | undefined,
  evidence: ProofPolicyEvidence,
): LocalProofReview {
  const policy = normalizeQuestProofPolicy(policyInput);
  const model = buildProofFormModel(policy, evidence);

  if (!model.canSubmit) {
    return {
      decision: 'needs_more_evidence',
      quality: 'needs_more_detail',
      reasoning: model.missingRequired[0] ?? 'Required proof is missing.',
      suggestedNextProof: model.missingRequired[0] ?? 'Add the required proof and try again.',
      missingRequired: model.missingRequired,
    };
  }

  return {
    decision: 'accepted',
    quality: policy.mode === 'declaration' ? 'accepted_strong' : 'accepted_weak',
    reasoning: policy.mode === 'declaration'
      ? 'Gate declaration accepted by deterministic local rules.'
      : 'Required proof is present. Progress accepted by local rules.',
    suggestedNextProof: policy.reviewMode === 'coach'
      ? 'Add one clearer result detail next time if it helps you track progress.'
      : 'Keep using the configured proof fields.',
    missingRequired: [],
  };
}

function inferLegacyMode(fallback: PolicyFallback): ProofMode {
  if (String(fallback.title ?? '').trim().toLowerCase() === 'awakening trial') return 'declaration';

  const requirements = normalizeRequirements(fallback.verificationRequirements);
  const joined = requirements.join(' ').toLowerCase();
  const signals: ProofMode[] = [];
  if (/\b(note|sentence|write|text)\b/.test(joined)) signals.push('note');
  if (/\b(timer|minutes?|time spent|duration)\b/.test(joined)) signals.push('timer');
  if (/\bscreenshot\b|screen shot/.test(joined)) signals.push('screenshot');
  else if (/\b(photo|image|picture)\b/.test(joined)) signals.push('photo');

  const unique = [...new Set(signals)];
  if (unique.length === 1) return unique[0];
  if (unique.length > 1) return 'mixed';
  if (fallback.proofStyle && fallback.proofStyle !== 'mixed') return fallback.proofStyle;
  return 'note';
}

function getModeDefaults(mode: Exclude<ProofMode, 'declaration' | 'self_check'>, fallback: PolicyFallback): QuestProofPolicy {
  const requirements = normalizeRequirements(fallback.verificationRequirements);
  const joined = requirements.join(' ').toLowerCase();
  const noteRequired = mode === 'note' || (mode === 'mixed' && isExplicitlyRequired(joined, ['note', 'sentence', 'text']));
  const attachmentRequired = mode === 'photo'
    || mode === 'screenshot'
    || (mode === 'mixed' && isExplicitlyRequired(joined, ['photo', 'screenshot', 'screen shot', 'image', 'picture']));
  const timerRequired = mode === 'timer' || (mode === 'mixed' && isExplicitlyRequired(joined, ['timer', 'minute', 'time spent', 'duration']));

  return {
    mode,
    noteRequired,
    attachmentRequired,
    timerRequired,
    reviewMode: fallback.difficulty === 'boss' ? 'strict' : 'coach',
  };
}

function isExplicitlyRequired(source: string, terms: string[]) {
  return terms.some((term) => {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?:required|must|need|attach|submit)\\s+(?:a\\s+|one\\s+|the\\s+)?${escaped}|${escaped}\\s+(?:required|needed)`).test(source);
  });
}

function normalizeRequirements(input: unknown): string[] {
  if (Array.isArray(input)) return input.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
  if (typeof input === 'string') return input.split(/\n|;|\u2022|\//).map((item) => item.trim()).filter(Boolean);
  return [];
}

function asRecord(input: unknown): Record<string, unknown> {
  return input && typeof input === 'object' && !Array.isArray(input) ? input as Record<string, unknown> : {};
}

function isProofMode(input: unknown): input is ProofMode {
  return typeof input === 'string' && proofModes.includes(input as ProofMode);
}

function isReviewMode(input: unknown): input is ProofReviewMode {
  return typeof input === 'string' && reviewModes.includes(input as ProofReviewMode);
}

function isProofType(input: unknown): input is ProofType {
  return input === 'note' || input === 'photo' || input === 'timer' || input === 'screenshot';
}

function booleanValue(input: unknown, fallback: boolean) {
  return typeof input === 'boolean' ? input : fallback;
}

function positiveSeconds(input: unknown) {
  return typeof input === 'number' && Number.isFinite(input) ? Math.max(0, input) : 0;
}
