import type { ProofQuality } from '../../proofReview';
import type { ProofEvidenceItem, QuestProofPolicy } from '../../system';

export type ProofReviewDecision = 'accepted' | 'rejected' | 'needs_more_evidence';

export type ProofQuestPayload = {
  id: string;
  title: string;
  description: string;
  stat_key: string;
  difficulty: string;
  stake?: number;
  verification_requirements: string[];
  proof_decision?: 'accepted' | 'rejected' | 'needs_more_evidence' | 'not_submitted';
  proof_quality?: ProofQuality;
  proof_policy?: QuestProofPolicy;
};

export type ProofPhotoMetadata = ProofEvidenceItem & { local_uri: string };

export type ProofFormResult = {
  decision: ProofReviewDecision;
  reasoning: string;
  quality: ProofQuality;
  suggested_next_proof: string;
  note: string;
  timer_seconds?: number;
  has_local_photo: boolean;
  photo?: ProofPhotoMetadata;
  photos?: ProofPhotoMetadata[];
  evidence_items: ProofPhotoMetadata[];
  evidence_count: number;
  proof_submission_id?: string;
  attempt_number?: number;
  review_source: 'ai' | 'local' | 'local_rule';
};
