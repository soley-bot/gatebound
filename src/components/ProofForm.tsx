import { useEffect, useRef, useState } from 'react';
import { Keyboard, StyleSheet, Text, View } from 'react-native';

import { uploadProofPhoto } from '../backend';
import { successHaptic, tapHaptic, warningHaptic } from '../deviceFeedback';
import {
  editProofAfterReview,
  presentProofReviewResult,
  resolveProofCompletionResult,
  type ProofCompletionOutcome,
  type ProofQuality,
} from '../proofReview';
import { buildProofFormModel, normalizeQuestProofPolicy, reviewProofLocally } from '../proofPolicy';
import { buildProofChecklist, normalizeRequirementText } from '../proofRequirements';
import { syncReviewProof } from '../sync';
import { AWAKENING_QUEST_ID } from '../system';
import { useSystemTheme } from './app-shell/SystemThemeProvider';
import {
  ProofActionRow,
  DeclarationProofForm,
  ProofDraftPanel,
  ProofReviewResultPanel,
  type ProofFormResult,
  type ProofPhotoMetadata,
  type ProofQuestPayload,
  type ProofReviewDecision,
} from './proof';
import { loadPicker, type Picker } from './proof/picker';

export type { ProofFormResult } from './proof';

const MAX_EVIDENCE_ITEMS = 3;

type Props = {
  questId: string;
  questTitle: string;
  verificationRequirements: string;
  quest?: ProofQuestPayload;
  payload?: unknown;
  initialNote?: string;
  initialTimerSeconds?: number;
  onSubmitted: (result: ProofFormResult) => ProofCompletionOutcome | void;
  onAcceptedContinue?: () => void;
  onCancel: () => void;
};

export default function ProofForm({
  questId,
  questTitle,
  verificationRequirements,
  quest,
  payload,
  initialNote,
  initialTimerSeconds,
  onSubmitted,
  onAcceptedContinue,
  onCancel,
}: Props) {
  const theme = useSystemTheme();
  const [note, setNote] = useState(initialNote ?? '');
  const [timerMinutes, setTimerMinutes] = useState(formatInitialTimerMinutes(initialTimerSeconds));
  const [photos, setPhotos] = useState<ProofPhotoMetadata[]>([]);
  const [optionalAttachmentsExpanded, setOptionalAttachmentsExpanded] = useState(false);
  const [picker] = useState<Picker | null>(() => loadPicker());
  const [phase, setPhase] = useState<'idle' | 'uploading' | 'submitting' | 'done'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ProofFormResult | null>(null);
  const [appliedRewardLabel, setAppliedRewardLabel] = useState<string | undefined>();
  const [acknowledged, setAcknowledged] = useState(false);
  const submitInFlightRef = useRef(false);
  const completionAppliedRef = useRef(false);
  const acknowledgedRef = useRef(false);
  const proofRequirements = normalizeRequirementText(quest?.verification_requirements?.length
    ? quest.verification_requirements
    : verificationRequirements.split(/\n|;|\u2022|\//));
  const proofPolicy = normalizeQuestProofPolicy(questId === AWAKENING_QUEST_ID
    ? {
        mode: 'declaration',
        noteRequired: true,
        attachmentRequired: false,
        timerRequired: false,
        reviewMode: 'auto_accept',
      }
    : quest?.proof_policy, {
    title: questTitle,
    verificationRequirements: proofRequirements,
    difficulty: quest?.difficulty,
  });
  const recordedTimerSeconds = Number.isFinite(initialTimerSeconds) && Number(initialTimerSeconds) > 0
    ? Number(initialTimerSeconds)
    : undefined;
  const currentTimerSeconds = recordedTimerSeconds ?? getTimerSeconds(timerMinutes);
  const formModel = buildProofFormModel(proofPolicy, {
    note,
    timerSeconds: getTimerSeconds(timerMinutes),
    recordedTimerSeconds,
    hasAttachment: photos.length > 0,
  });
  const proofChecklist = buildProofChecklist({
    title: questTitle,
    description: quest?.description,
    difficulty: quest?.difficulty,
    stake: quest?.stake,
    verificationRequirements: proofRequirements,
    previousDecision: quest?.proof_decision,
    previousQuality: quest?.proof_quality,
    proofPolicy,
  }, {
    note,
    timerSeconds: currentTimerSeconds,
    hasPhoto: photos.length > 0,
    photoCount: photos.length,
  });
  const canEdit = phase === 'idle';
  const canSubmit = formModel.canSubmit && canEdit && !submitInFlightRef.current;
  const submitDisabledHint = getSubmitDisabledHint(
    proofChecklist.missingRequired,
    canEdit,
    submitInFlightRef.current,
  );

  useEffect(() => {
    setNote(initialNote ?? '');
    setTimerMinutes(formatInitialTimerMinutes(initialTimerSeconds));
    setPhotos([]);
    setOptionalAttachmentsExpanded(false);
    setPhase('idle');
    setError(null);
    setResult(null);
    setAppliedRewardLabel(undefined);
    setAcknowledged(false);
    submitInFlightRef.current = false;
    completionAppliedRef.current = false;
    acknowledgedRef.current = false;
  }, [questId, initialNote, initialTimerSeconds]);

  async function handlePickPhoto() {
    if (!picker) return;
    if (photos.length >= MAX_EVIDENCE_ITEMS) {
      setError('EVIDENCE LIMIT REACHED');
      warningHaptic();
      return;
    }
    Keyboard.dismiss();
    tapHaptic();
    try {
      if (picker.requestMediaLibraryPermissionsAsync) {
        const perm = await picker.requestMediaLibraryPermissionsAsync();
        if (perm && perm.status && perm.status !== 'granted') {
          setError('PHOTO PERMISSION DENIED');
          warningHaptic();
          return;
        }
      }
      const remainingSlots = Math.max(0, MAX_EVIDENCE_ITEMS - photos.length);
      const res = await picker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.8,
        allowsMultipleSelection: remainingSlots > 1,
        selectionLimit: remainingSlots,
      });
      if (res && !res.canceled) {
        const selectedPhotos = getPhotoMetadataList(res, 'library', remainingSlots);
        if (selectedPhotos.length > 0) {
          setPhotos((current) => [...current, ...selectedPhotos].slice(0, MAX_EVIDENCE_ITEMS));
          successHaptic();
        }
      }
    } catch {
      setError('PHOTO PICK FAILED');
      warningHaptic();
    }
  }

  async function handleTakePhoto() {
    if (!picker?.launchCameraAsync) return;
    if (photos.length >= MAX_EVIDENCE_ITEMS) {
      setError('EVIDENCE LIMIT REACHED');
      warningHaptic();
      return;
    }
    Keyboard.dismiss();
    tapHaptic();
    try {
      if (picker.requestCameraPermissionsAsync) {
        const perm = await picker.requestCameraPermissionsAsync();
        if (perm && perm.status && perm.status !== 'granted') {
          setError('CAMERA PERMISSION DENIED');
          warningHaptic();
          return;
        }
      }
      const res = await picker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.75 });
      if (res && !res.canceled) {
        const selectedPhoto = getPhotoMetadata(res, 'camera');
        if (selectedPhoto) {
          setPhotos((current) => [...current, selectedPhoto].slice(0, MAX_EVIDENCE_ITEMS));
          successHaptic();
        }
      }
    } catch {
      setError('CAMERA FAILED');
      warningHaptic();
    }
  }

  function handleRemovePhoto(id: string) {
    tapHaptic();
    setPhotos((current) => current.filter((item) => item.id !== id));
  }

  async function handleSubmit() {
    if (!canSubmit || submitInFlightRef.current) return;
    submitInFlightRef.current = true;
    Keyboard.dismiss();
    tapHaptic();
    setError(null);
    let proofPhotos = photos;

    if (proofPolicy.reviewMode === 'auto_accept') {
      setPhase('submitting');
      submitAcceptedResult(createLocalResult(proofPhotos));
      return;
    }

    if (photos.length > 0) {
      setPhase('uploading');
      const nextPhotos: ProofPhotoMetadata[] = [];

      for (const item of photos) {
        if (item.storage_path) {
          nextPhotos.push({ ...item, uploaded: true, local_only: false, upload_status: 'uploaded' });
          continue;
        }

        setPhotos((current) => current.map((photoItem) =>
          photoItem.id === item.id ? { ...photoItem, upload_status: 'uploading', upload_error: undefined } : photoItem,
        ));

        try {
          const upload = await uploadProofPhoto(item.local_uri, questId, item.id);
          if (upload.error || !upload.path) {
            const uploadWarning = upload.error ?? 'Evidence upload failed.';
            nextPhotos.push(buildPhotoResult(item, undefined, uploadWarning));
            warningHaptic();
          } else {
            nextPhotos.push(buildPhotoResult(item, upload.path));
          }
        } catch (uploadError) {
          const uploadWarning = uploadError instanceof Error ? uploadError.message : 'Evidence upload failed.';
          nextPhotos.push(buildPhotoResult(item, undefined, uploadWarning));
          warningHaptic();
        }
      }

      proofPhotos = nextPhotos;
      setPhotos(proofPhotos);
    }

    const timerSeconds = currentTimerSeconds;
    const proofNote = note.trim();
    const uploadedPhotos = getStorageBackedProofPhotos(proofPhotos);
    const primaryPhoto = uploadedPhotos[0];
    const photoPath = primaryPhoto?.storage_path;
    const systemProofChecklist = buildProofChecklist({
      title: questTitle,
      description: quest?.description,
      difficulty: quest?.difficulty,
      stake: quest?.stake,
      verificationRequirements: proofRequirements,
      previousDecision: quest?.proof_decision,
      previousQuality: quest?.proof_quality,
      proofPolicy,
    }, {
      note: proofNote,
      timerSeconds,
      hasPhoto: proofPhotos.length > 0,
      photoCount: proofPhotos.length,
    });

    if (!systemProofChecklist.canSubmit) {
      setError(systemProofChecklist.missingRequired[0] ?? 'Add the required proof.');
      setPhase('idle');
      submitInFlightRef.current = false;
      warningHaptic();
      return;
    }

    setPhase('submitting');
    let response: {
      decision: string;
      reasoning: string;
      system_log: string;
      quality?: ProofQuality;
      suggested_next_proof?: string;
      proof_submission_id?: string;
      attempt_number?: number;
      error?: string;
    } | null = null;

    try {
      response = await syncReviewProof({
        quest_id: questId,
        note: proofNote,
        photo_path: photoPath,
        photo_metadata: primaryPhoto,
        evidence_items: uploadedPhotos,
        timer_seconds: timerSeconds,
        client_proof_rules: {
          strictness_label: systemProofChecklist.strictnessLabel,
          required_missing: systemProofChecklist.missingRequired,
          checklist: systemProofChecklist.items.map((item) => ({
            key: item.key,
            label: item.label,
            level: item.level,
            satisfied: item.satisfied,
          })),
        },
        quest,
        payload,
      });
    } catch {
      response = null;
    }

    if (!response || response.error) {
      submitAcceptedResult(createLocalResult(proofPhotos));
      return;
    }

    const proofQuality = response.quality ?? getFallbackQuality(response.decision);
    const reviewedResult: ProofFormResult = {
      decision: response.decision as ProofReviewDecision,
      reasoning: response.reasoning,
      quality: proofQuality,
      suggested_next_proof: response.suggested_next_proof ?? getFallbackSuggestion(proofQuality),
      note: proofNote,
      timer_seconds: timerSeconds,
      has_local_photo: proofPhotos.some((item) => item.local_only || item.upload_status !== 'uploaded'),
      photo: proofPhotos[0],
      photos: proofPhotos,
      evidence_items: proofPhotos,
      evidence_count: proofPhotos.length,
      proof_submission_id: response.proof_submission_id,
      attempt_number: response.attempt_number,
      review_source: 'ai',
    };

    if (reviewedResult.decision === 'accepted') {
      submitAcceptedResult(reviewedResult);
      return;
    }

    presentReviewedResult(reviewedResult);
  }

  function createLocalResult(evidenceItems: ProofPhotoMetadata[]): ProofFormResult {
    const localReview = reviewProofLocally(proofPolicy, {
      note: note.trim(),
      timerSeconds: getTimerSeconds(timerMinutes),
      recordedTimerSeconds,
      hasAttachment: evidenceItems.length > 0,
    });

    return {
      decision: localReview.decision,
      reasoning: localReview.reasoning,
      quality: localReview.quality,
      suggested_next_proof: localReview.suggestedNextProof,
      note: note.trim(),
      timer_seconds: currentTimerSeconds,
      has_local_photo: evidenceItems.some((item) => item.local_only || item.upload_status !== 'uploaded'),
      photo: evidenceItems[0],
      photos: evidenceItems,
      evidence_items: evidenceItems,
      evidence_count: evidenceItems.length,
      attempt_number: 1,
      review_source: 'local_rule',
    };
  }

  function submitAcceptedResult(acceptedResult: ProofFormResult) {
    if (acceptedResult.decision !== 'accepted') return;
    presentReviewedResult(acceptedResult);
  }

  function presentReviewedResult(reviewedResult: ProofFormResult) {
    const transition = presentProofReviewResult({
      draft: { note, timerMinutes, photos },
      decision: result?.decision ?? null,
      completionApplied: completionAppliedRef.current,
    }, reviewedResult.decision);

    if (transition.shouldApplyCompletion) {
      let completionOutcome: ProofCompletionOutcome;
      try {
        completionOutcome = onSubmitted(reviewedResult) ?? { applied: true };
      } catch (completionError) {
        completionOutcome = {
          applied: false,
          error: completionError instanceof Error ? completionError.message : 'QUEST COMPLETION DENIED',
        };
      }
      const completion = resolveProofCompletionResult(transition.state, completionOutcome);
      completionAppliedRef.current = completion.state.completionApplied;

      if (!completion.showResult) {
        setResult(null);
        setAppliedRewardLabel(undefined);
        setError(completion.error ?? 'QUEST COMPLETION DENIED');
        setPhase('idle');
        submitInFlightRef.current = false;
        warningHaptic();
        return;
      }

      setAppliedRewardLabel(completion.rewardLabel);
      setResult(reviewedResult);
      setPhase('done');
      submitInFlightRef.current = false;
      successHaptic();
      return;
    }

    completionAppliedRef.current = transition.state.completionApplied;
    setAppliedRewardLabel(undefined);
    setResult(reviewedResult);
    setPhase('done');
    submitInFlightRef.current = false;

    if (reviewedResult.decision !== 'accepted') warningHaptic();
  }

  function handleClearWeak() {
    if (proofPolicy.reviewMode === 'strict' || !formModel.canSubmit) return;
    submitInFlightRef.current = true;
    const localResult = createLocalResult(photos);
    submitAcceptedResult({
      ...localResult,
      reasoning: 'Plausible progress cleared with weak local proof.',
      quality: 'accepted_weak',
    });
  }

  function handleAcknowledge() {
    Keyboard.dismiss();
    if (!result || acknowledgedRef.current) return;
    acknowledgedRef.current = true;
    setAcknowledged(true);

    if (result.decision === 'accepted') {
      if (onAcceptedContinue) onAcceptedContinue();
      else onCancel();
      return;
    }

    onSubmitted(result);
  }

  function handleEditProof() {
    Keyboard.dismiss();
    tapHaptic();
    const editingState = editProofAfterReview({
      draft: { note, timerMinutes, photos },
      decision: result?.decision ?? null,
      completionApplied: completionAppliedRef.current,
    });
    if (editingState.decision !== null) return;

    setNote(editingState.draft.note);
    setTimerMinutes(editingState.draft.timerMinutes);
    setPhotos(editingState.draft.photos);
    setResult(null);
    setError(null);
    setAcknowledged(false);
    completionAppliedRef.current = editingState.completionApplied;
    acknowledgedRef.current = false;
    submitInFlightRef.current = false;
    setPhase('idle');
  }

  function handleCancel() {
    Keyboard.dismiss();
    onCancel();
  }

  const reviewResultPanel = result ? (
    <ProofReviewResultPanel
      result={result}
      rewardLabel={appliedRewardLabel}
      acknowledged={acknowledged}
      canClearWeak={proofPolicy.reviewMode !== 'strict' && formModel.canSubmit}
      onEditProof={handleEditProof}
      onClearWeak={handleClearWeak}
      onAcknowledge={handleAcknowledge}
    />
  ) : null;

  if (proofPolicy.mode === 'declaration' && !result) {
    return (
      <DeclarationProofForm
        title={questTitle.toUpperCase()}
        instruction={quest?.description?.trim() || getPrimaryRequirement(proofRequirements, proofPolicy.mode)}
        note={note}
        canSubmit={canSubmit}
        busy={phase !== 'idle'}
        error={error}
        onNoteChange={setNote}
        onSubmit={handleSubmit}
      />
    );
  }

  if (proofPolicy.mode === 'declaration') return reviewResultPanel;

  return (
    <View
      style={[
        styles.panel,
        {
          borderColor: theme.accentGlow,
          backgroundColor: theme.panel,
          borderRadius: theme.panelRadius,
        },
      ]}
    >
      <Text style={[styles.bracketLabel, { color: theme.text }]}>[ {theme.surfaceNoun.toUpperCase()} / PROOF ]</Text>
      <Text style={[styles.panelTitle, { color: theme.text }]}>{questTitle}</Text>
      <Text style={[styles.requirementText, { color: theme.textMuted }]}>{getPrimaryRequirement(proofRequirements, proofPolicy.mode)}</Text>

      {!result ? (
        <ProofDraftPanel
          model={formModel}
          note={note}
          timerMinutes={timerMinutes}
          recordedTimerSeconds={recordedTimerSeconds}
          optionalAttachmentsExpanded={optionalAttachmentsExpanded}
          canEdit={canEdit}
          canUsePhoto={Boolean(picker)}
          canUseCamera={Boolean(picker?.launchCameraAsync)}
          photos={photos}
          maxEvidenceItems={MAX_EVIDENCE_ITEMS}
          onNoteChange={setNote}
          onTimerMinutesChange={(value) => setTimerMinutes(sanitizeMinutesInput(value))}
          onShowOptionalAttachments={() => setOptionalAttachmentsExpanded(true)}
          onTakePhoto={handleTakePhoto}
          onPickPhoto={handlePickPhoto}
          onRemovePhoto={handleRemovePhoto}
        />
      ) : null}

      {error && !result ? <Text style={styles.errorText}>{error}</Text> : null}

      {phase === 'uploading' ? <Text style={styles.statusText}>SAVING PROOF...</Text> : null}
      {phase === 'submitting' ? <Text style={styles.statusText}>CHECKING PROOF...</Text> : null}

      {reviewResultPanel}

      {phase === 'idle' ? (
        <ProofActionRow
          canSubmit={canSubmit}
          disabledHint={submitDisabledHint}
          submitLabel={formModel.primaryActionLabel}
          onCancel={handleCancel}
          onSubmit={handleSubmit}
        />
      ) : null}
    </View>
  );
}

function getSubmitDisabledHint(missingRequired: string[], canEdit: boolean, submitting: boolean) {
  if (submitting) return 'Proof check is already running.';
  if (!canEdit) return 'Finish the current proof check before submitting again.';
  if (missingRequired.length === 0) return undefined;
  return missingRequired.length === 1
    ? missingRequired[0]
    : `${missingRequired[0]} ${missingRequired.length - 1} more required item(s) remain.`;
}

function getStorageBackedProofPhotos(photos: ProofPhotoMetadata[]) {
  return photos.filter((photo) => {
    const storagePath = typeof photo.storage_path === 'string' ? photo.storage_path.trim() : '';
    return storagePath.length > 0 && photo.uploaded && !photo.local_only && photo.upload_status === 'uploaded';
  });
}

function getPrimaryRequirement(requirements: string[], mode: string) {
  if (mode === 'declaration') return 'Write one sentence about what you want The System to train you toward.';
  if (mode === 'self_check') return 'Confirm that the quest action is complete.';
  if (mode === 'note') return 'Add one short note showing what you completed.';
  if (mode === 'timer') return 'Use the recorded time for this quest.';
  if (mode === 'photo') return 'Add one photo showing the finished result.';
  if (mode === 'screenshot') return 'Add one screenshot showing the finished result.';
  const requirement = requirements[0]?.trim() || 'Show the requested progress.';
  return requirement.length > 120 ? `${requirement.slice(0, 117).trim()}...` : requirement;
}

function getPhotoMetadata(result: any, source: ProofPhotoMetadata['source']): ProofPhotoMetadata | null {
  const asset = result?.assets?.[0] ?? result;
  const uri = typeof asset?.uri === 'string' ? asset.uri : null;
  if (!uri) return null;

  return {
    id: createEvidenceId(),
    type: 'image',
    local_uri: uri,
    uploaded: false,
    local_only: true,
    upload_status: 'local',
    source,
    picked_at: Date.now(),
    width: typeof asset.width === 'number' ? asset.width : undefined,
    height: typeof asset.height === 'number' ? asset.height : undefined,
    file_name: typeof asset.fileName === 'string' ? asset.fileName : undefined,
    file_size: typeof asset.fileSize === 'number' ? asset.fileSize : undefined,
    mime_type: typeof asset.mimeType === 'string' ? asset.mimeType : undefined,
  };
}

function getPhotoMetadataList(result: any, source: ProofPhotoMetadata['source'], limit: number): ProofPhotoMetadata[] {
  const assets: unknown[] = Array.isArray(result?.assets) ? result.assets : [result];

  return assets
    .slice(0, Math.max(0, limit))
    .map((asset: unknown) => getPhotoMetadata(asset, source))
    .filter((item): item is ProofPhotoMetadata => item !== null);
}

function buildPhotoResult(
  photo: ProofPhotoMetadata,
  storagePath?: string,
  uploadError?: string,
): ProofPhotoMetadata {
  return {
    ...photo,
    storage_path: storagePath,
    uploaded: Boolean(storagePath),
    local_only: !storagePath,
    upload_status: storagePath ? 'uploaded' : uploadError ? 'failed' : 'local',
    upload_error: uploadError,
  };
}

function createEvidenceId() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function getFallbackQuality(decision: string): ProofQuality {
  if (decision === 'accepted') return 'accepted_strong';
  if (decision === 'rejected') return 'rejected';
  return 'needs_more_detail';
}

function getFallbackSuggestion(quality: ProofQuality) {
  if (quality === 'accepted_strong') return 'Keep using this proof style.';
  if (quality === 'accepted_weak') return 'Add one clearer detail next time: time, result, or photo.';
  if (quality === 'needs_more_detail') return 'Add what you did, when you did it, and one visible proof.';
  return 'Retry with a clearer note, timer, or photo proof.';
}

function sanitizeMinutesInput(value: string) {
  const cleaned = value.replace(/[^0-9.]/g, '');
  const parts = cleaned.split('.');
  if (parts.length <= 1) return cleaned;
  return `${parts[0]}.${parts.slice(1).join('')}`;
}

function getTimerSeconds(value: string) {
  const minutes = value.trim().length > 0 ? Number(value) : undefined;
  return Number.isFinite(minutes as number) ? Math.max(0, Math.round((minutes as number) * 60)) : undefined;
}

function formatInitialTimerMinutes(timerSeconds?: number) {
  if (!Number.isFinite(timerSeconds)) return '';
  const minutes = Math.max(0, Math.round((timerSeconds as number) / 60));
  return minutes > 0 ? String(minutes) : '';
}

const styles = StyleSheet.create({
  panel: {
    borderWidth: 1,
    borderColor: 'rgba(107, 219, 255, 0.34)',
    backgroundColor: 'rgba(7, 24, 48, 0.84)',
    padding: 12,
    gap: 8,
  },
  bracketLabel: {
    color: '#BAE6FD',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0,
  },
  panelTitle: {
    color: '#DBF3FF',
    fontFamily: 'ChakraPetch_700Bold',
    fontSize: 17,
    fontWeight: '900',
  },
  requirementText: {
    fontFamily: 'JetBrainsMono_400Regular',
    fontSize: 11,
    lineHeight: 16,
  },
  errorText: {
    color: '#FF5C72',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 11,
    letterSpacing: 0,
    marginTop: 4,
  },
  statusText: {
    color: '#FBBF24',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 11,
    letterSpacing: 0,
    marginTop: 6,
  },
});
