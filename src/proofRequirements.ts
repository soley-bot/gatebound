export type ProofSignal = 'note' | 'timer' | 'photo' | 'supporting_signal';
export type ProofRequirementLevel = 'required' | 'recommended' | 'optional';
export type ProofDecisionLike = 'accepted' | 'rejected' | 'needs_more_evidence' | 'not_submitted';
export type ProofQualityLike = 'accepted_strong' | 'accepted_weak' | 'needs_more_detail' | 'rejected';

export type ProofRequirementInput = {
  title?: string;
  description?: string;
  difficulty?: string;
  stake?: number;
  verificationRequirements?: string[];
  previousDecision?: ProofDecisionLike;
  previousQuality?: ProofQualityLike;
  proofPolicy?: QuestProofPolicy;
};

export type ProofEvidenceInput = {
  note?: string;
  timerSeconds?: number;
  hasPhoto?: boolean;
  photoCount?: number;
};

export type ProofChecklistItem = {
  key: ProofSignal;
  label: string;
  detail: string;
  level: ProofRequirementLevel;
  satisfied: boolean;
  missingText: string;
};

export type ProofChecklist = {
  items: ProofChecklistItem[];
  missingRequired: string[];
  canSubmit: boolean;
  noteMinimumChars: number;
  guideTitle: string;
  guideLines: string[];
  strictnessLabel: string;
};

export function buildProofChecklist(
  input: ProofRequirementInput,
  evidence: ProofEvidenceInput,
): ProofChecklist {
  if (input.proofPolicy) {
    return buildStructuredProofChecklist(input.proofPolicy, evidence);
  }

  const requirements = normalizeRequirementText(input.verificationRequirements);
  const joined = `${input.title ?? ''} ${input.description ?? ''} ${requirements.join(' ')}`.toLowerCase();
  const noteText = evidence.note?.trim() ?? '';
  const timerSeconds = Number.isFinite(evidence.timerSeconds) ? Math.max(0, Number(evidence.timerSeconds)) : 0;
  const photoCount = Number.isFinite(evidence.photoCount) ? Math.max(0, Math.trunc(Number(evidence.photoCount))) : 0;
  const hasPhoto = Boolean(evidence.hasPhoto) || photoCount > 0;
  const hardOrHighStake = input.difficulty === 'hard' || input.difficulty === 'boss' || (input.stake ?? 0) >= 4;
  const retryNeedsProof = input.previousDecision === 'rejected'
    || input.previousDecision === 'needs_more_evidence'
    || input.previousQuality === 'accepted_weak'
    || input.previousQuality === 'needs_more_detail';
  const noteMinimumChars = hardOrHighStake || retryNeedsProof ? 20 : 10;
  const photoIntent = getIntentLevel(joined, ['photo', 'screenshot', 'screen shot', 'image', 'picture']);
  const timerIntent = getIntentLevel(joined, ['timer', 'minute', 'time spent', 'work block', 'focus block']);
  const postLikeQuest = /\b(post|posted|publish|published|schedule|scheduled|draft|record|clip|video)\b/.test(joined);
  const socialQuest = /\b(creator|comment|interact|reply|dm|message)\b/.test(joined);
  const analysisQuest = /\b(analy[sz]e|trend|review|outline|brainstorm|plan)\b/.test(joined);
  const photoLevel = elevateForContext(photoIntent, hardOrHighStake && postLikeQuest);
  const timerLevel = elevateForContext(timerIntent, hardOrHighStake && !postLikeQuest && (analysisQuest || retryNeedsProof));
  const needsSupportingSignal = hardOrHighStake && photoLevel !== 'required' && timerLevel !== 'required';
  const items: ProofChecklistItem[] = [
    {
      key: 'note',
      label: 'Note',
      detail: `Write at least ${noteMinimumChars} characters about what changed or what you finished.`,
      level: 'required',
      satisfied: noteText.length >= noteMinimumChars,
      missingText: `Add a proof note with at least ${noteMinimumChars} characters.`,
    },
  ];

  if (timerIntent || needsSupportingSignal || hardOrHighStake || retryNeedsProof) {
    items.push({
      key: 'timer',
      label: 'Timer',
      detail: timerLevel === 'required'
        ? 'Add the minutes spent before submitting.'
        : 'Add minutes when time spent helps prove the work.',
      level: timerLevel,
      satisfied: timerSeconds > 0,
      missingText: 'Add time spent in minutes.',
    });
  }

  if (photoIntent || needsSupportingSignal || postLikeQuest || socialQuest || retryNeedsProof) {
    items.push({
      key: 'photo',
      label: postLikeQuest || photoIntent ? 'Photo or screenshot' : 'Photo',
      detail: photoLevel === 'required'
        ? 'Attach at least one screenshot or photo that shows the finished work. Up to 3 images can support the proof.'
        : 'Attach up to 3 images if they make the result easier to judge.',
      level: photoLevel,
      satisfied: hasPhoto,
      missingText: 'Attach a photo or screenshot.',
    });
  }

  if (needsSupportingSignal) {
    items.push({
      key: 'supporting_signal',
      label: 'Second proof signal',
      detail: 'Hard or high-stake quests need the note plus a timer or photo.',
      level: 'required',
      satisfied: timerSeconds > 0 || hasPhoto,
      missingText: 'Add either a timer or a photo for this higher-stake quest.',
    });
  }

  const missingRequired = items
    .filter((item) => item.level === 'required' && !item.satisfied)
    .map((item) => item.missingText);
  const guide = buildProofGuide(joined, postLikeQuest, socialQuest, analysisQuest);

  return {
    items,
    missingRequired,
    canSubmit: missingRequired.length === 0,
    noteMinimumChars,
    guideTitle: guide.title,
    guideLines: guide.lines,
    strictnessLabel: hardOrHighStake
      ? 'High-stake proof'
      : retryNeedsProof
      ? 'Retry proof'
      : 'Fast proof',
  };
}

function buildStructuredProofChecklist(
  policyInput: QuestProofPolicy,
  evidence: ProofEvidenceInput,
): ProofChecklist {
  const policy = normalizeQuestProofPolicy(policyInput);
  const model = buildProofFormModel(policy, {
    note: evidence.note,
    timerSeconds: evidence.timerSeconds,
    hasAttachment: Boolean(evidence.hasPhoto) || Number(evidence.photoCount) > 0,
  });
  const notePresent = Boolean(evidence.note?.trim());
  const timerPresent = Number(evidence.timerSeconds) > 0;
  const photoPresent = Boolean(evidence.hasPhoto) || Number(evidence.photoCount) > 0;
  const items: ProofChecklistItem[] = [];

  if (model.showNote) {
    items.push({
      key: 'note',
      label: policy.mode === 'declaration' ? 'Declaration' : 'Note',
      detail: policy.noteRequired ? 'Add the configured proof note.' : 'A short note is optional.',
      level: policy.noteRequired ? 'required' : 'optional',
      satisfied: notePresent,
      missingText: 'Add the required proof note.',
    });
  }

  if (model.showTimer) {
    items.push({
      key: 'timer',
      label: 'Timer',
      detail: policy.timerRequired ? 'Use the recorded time or enter the required duration.' : 'Recorded time is optional.',
      level: policy.timerRequired ? 'required' : 'optional',
      satisfied: timerPresent,
      missingText: 'Record the required time.',
    });
  }

  if (model.showAttachments) {
    items.push({
      key: 'photo',
      label: policy.mode === 'screenshot' ? 'Screenshot' : 'Photo or screenshot',
      detail: policy.attachmentRequired ? 'Add the configured image proof.' : 'Image proof is optional.',
      level: policy.attachmentRequired ? 'required' : 'optional',
      satisfied: photoPresent,
      missingText: 'Add the required screenshot or photo.',
    });
  }

  return {
    items,
    missingRequired: model.missingRequired,
    canSubmit: model.canSubmit,
    noteMinimumChars: policy.noteRequired ? 1 : 0,
    guideTitle: '',
    guideLines: [],
    strictnessLabel: policy.reviewMode === 'strict'
      ? 'Strict proof'
      : policy.reviewMode === 'auto_accept'
      ? 'Local declaration'
      : 'Fair proof',
  };
}

export function normalizeRequirementText(requirements?: string[]) {
  const cleaned = (requirements ?? [])
    .flatMap((requirement) => requirement.split(/\n|;|\u2022|\//))
    .map((requirement) => requirement.trim())
    .filter(Boolean);

  return cleaned.length > 0 ? cleaned : ['Add a short proof note, optional photo, and optional time spent before submitting.'];
}

function getIntentLevel(source: string, terms: string[]): ProofRequirementLevel | null {
  const hasTerm = terms.some((term) => source.includes(term));
  if (!hasTerm) return null;

  const optionalPattern = new RegExp(`optional\\s+(?:${terms.map(escapeRegExp).join('|')})`);
  const requiredPattern = new RegExp(`(?:required|must|need|attach|submit)\\s+(?:a\\s+|one\\s+)?(?:${terms.map(escapeRegExp).join('|')})`);

  if (requiredPattern.test(source)) return 'required';
  if (optionalPattern.test(source)) return 'optional';
  return 'recommended';
}

function elevateForContext(level: ProofRequirementLevel | null, shouldRequire: boolean): ProofRequirementLevel {
  if (shouldRequire) return 'required';
  return level ?? 'optional';
}

function buildProofGuide(source: string, postLikeQuest: boolean, socialQuest: boolean, analysisQuest: boolean) {
  if (postLikeQuest) {
    return {
      title: 'POST PROOF TEMPLATE',
      lines: ['Result: what was drafted, recorded, posted, or scheduled', 'Proof: screenshot/photo if the result is visible', 'Time: when it happened or how long it took'],
    };
  }

  if (socialQuest) {
    return {
      title: 'CREATOR INTERACTION TEMPLATE',
      lines: ['Who: creator names or handles', 'Action: what you commented, replied, or sent', 'Proof: screenshot if the interaction is visible'],
    };
  }

  if (analysisQuest || /\b(plan|outline|brainstorm)\b/.test(source)) {
    return {
      title: 'ANALYSIS PROOF TEMPLATE',
      lines: ['What: the ideas, outline, or trends you found', 'Use: how it affects your next action', 'Time: add minutes if this was a work block'],
    };
  }

  return {
    title: 'PROOF HELP',
    lines: ['Note: explain what you completed', 'Photo: attach one if it makes the result clearer', 'Time: add minutes if duration matters'],
  };
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
import { buildProofFormModel, normalizeQuestProofPolicy } from './proofPolicy';
import type { QuestProofPolicy } from './systemTypes';
