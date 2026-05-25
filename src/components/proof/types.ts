import type { ProofQuality } from '../../proofReview';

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
};

export type ProofPhotoMetadata = {
  local_uri: string;
  storage_path?: string;
  uploaded: boolean;
  local_only: boolean;
  source: 'camera' | 'library';
  picked_at: number;
  width?: number;
  height?: number;
  file_name?: string;
  file_size?: number;
  mime_type?: string;
  upload_error?: string;
};

export type ProofFormResult = {
  decision: ProofReviewDecision;
  reasoning: string;
  quality: ProofQuality;
  suggested_next_proof: string;
  note: string;
  timer_seconds?: number;
  has_local_photo: boolean;
  photo?: ProofPhotoMetadata;
  proof_submission_id?: string;
  attempt_number?: number;
  review_source: 'ai' | 'local' | 'local_rule';
};
