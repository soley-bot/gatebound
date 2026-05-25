import type { ProofQuality } from './proofReview';
import type { ProofDecision } from './system';

export type ProofStatusTone = 'success' | 'warning' | 'danger' | 'muted';
export type ProofStatusIconType = 'note' | 'timer' | 'photo' | 'screenshot';
export type ProofStatusIconStatus = 'required' | 'recommended' | 'optional' | 'satisfied' | 'failed';

export type ProofStatusMeta = {
  label: string;
  tone: ProofStatusTone;
  iconType: ProofStatusIconType;
  iconStatus: ProofStatusIconStatus;
  guidance: string;
};

export function proofStatusMeta(input: { decision?: ProofDecision; quality?: ProofQuality }): ProofStatusMeta {
  if (input.quality === 'accepted_strong') {
    return {
      label: '[ STRONG PROOF ]',
      tone: 'success',
      iconType: 'photo',
      iconStatus: 'satisfied',
      guidance: 'Proof is clear enough to strengthen future System memory.',
    };
  }

  if (input.quality === 'accepted_weak') {
    return {
      label: '[ ACCEPTED / WEAK ]',
      tone: 'warning',
      iconType: 'note',
      iconStatus: 'recommended',
      guidance: 'Accepted, but future proof should add time, result, or photo detail.',
    };
  }

  if (input.quality === 'needs_more_detail' || input.decision === 'needs_more_evidence') {
    return {
      label: '[ NEEDS MORE DETAIL ]',
      tone: 'warning',
      iconType: 'screenshot',
      iconStatus: 'required',
      guidance: 'Add what happened, when it happened, and one visible proof signal.',
    };
  }

  if (input.quality === 'rejected' || input.decision === 'rejected') {
    return {
      label: '[ REJECTED ]',
      tone: 'danger',
      iconType: 'note',
      iconStatus: 'failed',
      guidance: 'Retry with clearer evidence before the reward can resolve.',
    };
  }

  if (input.decision === 'accepted') {
    return {
      label: '[ ACCEPTED ]',
      tone: 'success',
      iconType: 'note',
      iconStatus: 'satisfied',
      guidance: 'Proof accepted.',
    };
  }

  return {
    label: '[ NOT SUBMITTED ]',
    tone: 'muted',
    iconType: 'note',
    iconStatus: 'optional',
    guidance: 'Submit proof to let the System review this quest.',
  };
}
