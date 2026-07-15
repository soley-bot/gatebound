import type { ProofDecision } from './system';

export type ProofQuality = 'accepted_strong' | 'accepted_weak' | 'needs_more_detail' | 'rejected';

export type ProofReview = {
  decision: ProofDecision;
  reasoning: string;
  system_log: string;
  quality: ProofQuality;
  suggested_next_proof: string;
  proof_submission_id?: string;
  attempt_number?: number;
  error?: string;
};

export type ProofReviewPresentationDecision = Exclude<ProofDecision, 'not_submitted'>;

export type ProofReviewPresentationState<TDraft> = {
  draft: TDraft;
  decision: ProofReviewPresentationDecision | null;
  completionApplied: boolean;
};

export type ProofCompletionOutcome = {
  applied: boolean;
  rewardLabel?: string;
  error?: string;
};

export function presentProofReviewResult<TDraft>(
  state: ProofReviewPresentationState<TDraft>,
  decision: ProofReviewPresentationDecision,
) {
  const shouldApplyCompletion = decision === 'accepted' && !state.completionApplied;

  return {
    state: {
      ...state,
      decision,
      completionApplied: state.completionApplied || decision === 'accepted',
    },
    shouldApplyCompletion,
  };
}

export function editProofAfterReview<TDraft>(
  state: ProofReviewPresentationState<TDraft>,
): ProofReviewPresentationState<TDraft> {
  if (state.decision === 'accepted') return state;
  return { ...state, decision: null };
}

export function resolveProofCompletionResult<TDraft>(
  state: ProofReviewPresentationState<TDraft>,
  outcome: ProofCompletionOutcome,
) {
  if (!outcome.applied) {
    return {
      state: { ...state, decision: null, completionApplied: false },
      showResult: false,
      rewardLabel: undefined,
      error: outcome.error,
    };
  }

  return {
    state,
    showResult: state.decision === 'accepted',
    rewardLabel: outcome.rewardLabel,
    error: undefined,
  };
}

export function normalizeProofReview(input: Partial<ProofReview> | null | undefined): ProofReview {
  const decision = normalizeDecision(input?.decision);
  const fallbackQuality: ProofQuality = decision === 'accepted'
    ? 'accepted_strong'
    : decision === 'needs_more_evidence'
    ? 'needs_more_detail'
    : 'rejected';
  const quality = normalizeQuality(input?.quality, fallbackQuality);

  return {
    decision,
    reasoning: clampText(input?.reasoning, 'Proof was reviewed.', 220),
    system_log: clampText(input?.system_log, 'Proof review completed.', 180),
    quality,
    suggested_next_proof: clampText(
      input?.suggested_next_proof,
      getFallbackSuggestion(quality),
      140,
    ),
    proof_submission_id: typeof input?.proof_submission_id === 'string' ? input.proof_submission_id : undefined,
    attempt_number: Number.isFinite(input?.attempt_number) ? Math.max(1, Math.trunc(Number(input?.attempt_number))) : undefined,
    error: input?.error,
  };
}

export function getProofQualityLabel(quality: ProofQuality) {
  const labels: Record<ProofQuality, string> = {
    accepted_strong: '[ STRONG PROOF ]',
    accepted_weak: '[ ACCEPTED / WEAK ]',
    needs_more_detail: '[ NEEDS MORE DETAIL ]',
    rejected: '[ REJECTED ]',
  };

  return labels[quality];
}

function normalizeDecision(value: unknown): ProofDecision {
  if (value === 'accepted' || value === 'rejected' || value === 'needs_more_evidence') return value;
  return 'needs_more_evidence';
}

function normalizeQuality(value: unknown, fallback: ProofQuality): ProofQuality {
  if (
    value === 'accepted_strong'
    || value === 'accepted_weak'
    || value === 'needs_more_detail'
    || value === 'rejected'
  ) {
    return value;
  }
  return fallback;
}

function getFallbackSuggestion(quality: ProofQuality) {
  if (quality === 'accepted_strong') return 'Keep using this proof style.';
  if (quality === 'accepted_weak') return 'Add one clearer detail next time: time, result, or photo.';
  if (quality === 'needs_more_detail') return 'Add what you did, when you did it, and one visible proof.';
  return 'Retry with a clearer note, timer, or photo proof.';
}

function clampText(value: unknown, fallback: string, maxLength: number) {
  const text = typeof value === 'string' && value.trim().length > 0 ? value.trim() : fallback;
  return text.length <= maxLength ? text : `${text.slice(0, Math.max(0, maxLength - 3)).trim()}...`;
}
