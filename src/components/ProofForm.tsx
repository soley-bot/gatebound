import { useEffect, useRef, useState } from 'react';
import { Keyboard, StyleSheet, Text, View } from 'react-native';

import { uploadProofPhoto } from '../backend';
import { successHaptic, tapHaptic, warningHaptic } from '../deviceFeedback';
import type { ProofQuality } from '../proofReview';
import { buildProofChecklist, normalizeRequirementText } from '../proofRequirements';
import { syncReviewProof } from '../sync';
import { useSystemTheme } from './app-shell/SystemThemeProvider';
import {
  ProofActionRow,
  ProofDraftPanel,
  ProofFallbackPanel,
  ProofRequirementPanel,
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
  onSubmitted: (result: ProofFormResult) => void;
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
  onCancel,
}: Props) {
  const theme = useSystemTheme();
  const [note, setNote] = useState(initialNote ?? '');
  const [timerMinutes, setTimerMinutes] = useState(formatInitialTimerMinutes(initialTimerSeconds));
  const [photos, setPhotos] = useState<ProofPhotoMetadata[]>([]);
  const [picker] = useState<Picker | null>(() => loadPicker());
  const [phase, setPhase] = useState<'idle' | 'uploading' | 'submitting' | 'done' | 'fallback'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [photoUploadError, setPhotoUploadError] = useState<string | null>(null);
  const [result, setResult] = useState<ProofFormResult | null>(null);
  const [acknowledged, setAcknowledged] = useState(false);
  const submitInFlightRef = useRef(false);
  const acknowledgedRef = useRef(false);
  const proofRequirements = normalizeRequirementText(quest?.verification_requirements?.length
    ? quest.verification_requirements
    : verificationRequirements.split(/\n|;|\u2022|\//));
  const currentTimerSeconds = getTimerSeconds(timerMinutes);
  const proofChecklist = buildProofChecklist({
    title: questTitle,
    description: quest?.description,
    difficulty: quest?.difficulty,
    stake: quest?.stake,
    verificationRequirements: proofRequirements,
    previousDecision: quest?.proof_decision,
    previousQuality: quest?.proof_quality,
  }, {
    note,
    timerSeconds: currentTimerSeconds,
    hasPhoto: photos.length > 0,
    photoCount: photos.length,
  });
  const checklistItems = proofChecklist.items.map((item) => ({
    id: item.key,
    label: item.label,
    detail: item.detail,
    level: item.level,
    satisfied: item.satisfied,
  }));
  const hasPrefilledRetry = Boolean(initialNote?.trim()) || Number.isFinite(initialTimerSeconds);
  const canEdit = phase === 'idle' || phase === 'fallback';
  const canSubmit = proofChecklist.canSubmit && canEdit && !submitInFlightRef.current;
  const submitDisabledHint = getSubmitDisabledHint(
    proofChecklist.missingRequired,
    canEdit,
    submitInFlightRef.current,
  );

  useEffect(() => {
    setNote(initialNote ?? '');
    setTimerMinutes(formatInitialTimerMinutes(initialTimerSeconds));
    setPhotos([]);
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

  function handleRetryPhoto(id: string) {
    tapHaptic();
    setPhotos((current) => current.map((item) =>
      item.id === id
        ? { ...item, upload_status: 'local', uploaded: false, local_only: true, upload_error: undefined, storage_path: undefined }
        : item,
    ));
    setPhotoUploadError(null);
  }

  async function handleSubmit() {
    if (!canSubmit || submitInFlightRef.current) return;
    submitInFlightRef.current = true;
    Keyboard.dismiss();
    tapHaptic();
    setError(null);
    setPhotoUploadError(null);
    let proofPhotos = photos;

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
    const failedUploadCount = proofPhotos.filter((item) => item.upload_status === 'failed').length;
    if (failedUploadCount > 0) {
      setPhotoUploadError(`${failedUploadCount} evidence upload(s) stayed local.`);
    }
    const systemProofChecklist = buildProofChecklist({
      title: questTitle,
      description: quest?.description,
      difficulty: quest?.difficulty,
      stake: quest?.stake,
      verificationRequirements: proofRequirements,
      previousDecision: quest?.proof_decision,
      previousQuality: quest?.proof_quality,
    }, {
      note: proofNote,
      timerSeconds,
      hasPhoto: uploadedPhotos.length > 0,
      photoCount: uploadedPhotos.length,
    });

    if (!systemProofChecklist.canSubmit) {
      setError(formatUploadedProofError(systemProofChecklist.missingRequired, failedUploadCount));
      setPhase('fallback');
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
      setError(formatProofError(response?.error));
      setPhase('fallback');
      submitInFlightRef.current = false;
      warningHaptic();
      return;
    }

    const proofQuality = response.quality ?? getFallbackQuality(response.decision);
    setResult({
      decision: response.decision as ProofReviewDecision,
      reasoning: response.reasoning,
      quality: proofQuality,
      suggested_next_proof: response.suggested_next_proof ?? getFallbackSuggestion(proofQuality),
      note: proofNote,
      timer_seconds: timerSeconds,
      has_local_photo: proofPhotos.some((item) => item.local_only || item.upload_status !== 'uploaded'),
      photo: primaryPhoto,
      photos: uploadedPhotos,
      evidence_items: uploadedPhotos,
      evidence_count: uploadedPhotos.length,
      proof_submission_id: response.proof_submission_id,
      attempt_number: response.attempt_number,
      review_source: 'ai',
    });
    setPhase('done');
    submitInFlightRef.current = false;
    response.decision === 'accepted' ? successHaptic() : warningHaptic();
  }

  function handleLocalAccept() {
    if (result || submitInFlightRef.current) return;
    if (!proofChecklist.canSubmit) {
      setError(proofChecklist.missingRequired[0] ?? 'Add the required proof before local review.');
      warningHaptic();
      return;
    }
    submitInFlightRef.current = true;
    Keyboard.dismiss();
    tapHaptic();
    const fallback = {
      decision: 'accepted' as ProofReviewDecision,
      reasoning: 'Local proof rules passed. Reward can be granted, but System review will still be stronger.',
      quality: 'accepted_weak' as ProofQuality,
      suggested_next_proof: 'Use System proof check later for stronger feedback and cleaner proof memory.',
      note: note.trim(),
      timer_seconds: currentTimerSeconds,
      has_local_photo: photos.length > 0,
      photo: photos[0],
      photos,
      evidence_items: photos,
      evidence_count: photos.length,
      attempt_number: 1,
      review_source: 'local_rule' as const,
    };
    setResult(fallback);
    setPhase('done');
    submitInFlightRef.current = false;
  }

  function handleAcknowledge() {
    Keyboard.dismiss();
    if (!result || acknowledgedRef.current) return;
    acknowledgedRef.current = true;
    setAcknowledged(true);
    onSubmitted(result);
  }

  function handleEditProof() {
    Keyboard.dismiss();
    tapHaptic();
    setResult(null);
    setError(null);
    setPhotoUploadError(null);
    setAcknowledged(false);
    acknowledgedRef.current = false;
    submitInFlightRef.current = false;
    setPhase('idle');
  }

  function handleCancel() {
    Keyboard.dismiss();
    onCancel();
  }

  function handleRetryAiCheck() {
    if (submitInFlightRef.current) return;
    setError(null);
    setPhase('idle');
    tapHaptic();
    setTimeout(() => void handleSubmit(), 80);
  }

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

      <ProofRequirementPanel
        strictnessLabel={proofChecklist.strictnessLabel}
        requirements={proofRequirements}
        checklistItems={checklistItems}
        canSubmit={proofChecklist.canSubmit}
        canEdit={canEdit}
        missingRequired={proofChecklist.missingRequired}
      />

      {!result ? (
        <ProofDraftPanel
          note={note}
          timerMinutes={timerMinutes}
          guideTitle={proofChecklist.guideTitle}
          guideLines={proofChecklist.guideLines}
          noteMinimumChars={proofChecklist.noteMinimumChars}
          hasPrefilledRetry={hasPrefilledRetry}
          canEdit={canEdit}
          canUsePhoto={Boolean(picker)}
          canUseCamera={Boolean(picker?.launchCameraAsync)}
          photos={photos}
          maxEvidenceItems={MAX_EVIDENCE_ITEMS}
          onNoteChange={setNote}
          onTimerMinutesChange={(value) => setTimerMinutes(sanitizeMinutesInput(value))}
          onTakePhoto={handleTakePhoto}
          onPickPhoto={handlePickPhoto}
          onRemovePhoto={handleRemovePhoto}
          onRetryPhoto={handleRetryPhoto}
        />
      ) : null}

      {photoUploadError && !result ? (
        <Text style={styles.warningText}>
          {photoUploadError} Try System again to upload, or complete with weak local proof.
        </Text>
      ) : null}

      {error && phase !== 'fallback' && !result ? <Text style={styles.errorText}>{error}</Text> : null}

      {phase === 'uploading' ? <Text style={styles.statusText}>UPLOADING...</Text> : null}
      {phase === 'submitting' ? <Text style={styles.statusText}>CHECKING PROOF...</Text> : null}

      {phase === 'fallback' && !result ? (
        <ProofFallbackPanel
          message={error ?? 'The proof was saved on this phone. Try System again or use local proof rules.'}
          canRetrySystem={canSubmit}
          onRetrySystem={handleRetryAiCheck}
          onLocalAccept={handleLocalAccept}
        />
      ) : null}

      {result ? (
        <ProofReviewResultPanel
          result={result}
          acknowledged={acknowledged}
          onEditProof={handleEditProof}
          onAcknowledge={handleAcknowledge}
        />
      ) : null}

      {phase === 'idle' ? (
        <ProofActionRow
          canSubmit={canSubmit}
          disabledHint={submitDisabledHint}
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

function formatProofError(error?: string) {
  if (!error) return 'System check failed. You can try again or use local proof rules.';
  if (/sign in/i.test(error)) return 'Sign in in Settings to use System check. Local proof rules can still check the required items.';
  if (/quota|credits?|prepaid|AI_PROVIDER/i.test(error)) {
    return 'System credits are exhausted. Try later or use local proof rules if the checklist is complete.';
  }
  if (/limit/i.test(error)) return 'Daily System check limit reached. Local proof rules can still check the required items.';
  if (/network|fetch|timeout/i.test(error)) return 'Network issue. Try System again or use local proof rules.';
  return error.length > 120 ? `${error.slice(0, 117).trim()}...` : error;
}

function getStorageBackedProofPhotos(photos: ProofPhotoMetadata[]) {
  return photos.filter((photo) => {
    const storagePath = typeof photo.storage_path === 'string' ? photo.storage_path.trim() : '';
    return storagePath.length > 0 && photo.uploaded && !photo.local_only && photo.upload_status === 'uploaded';
  });
}

function formatUploadedProofError(missingRequired: string[], failedUploadCount: number) {
  const missing = missingRequired[0] ?? 'Required proof is missing.';
  if (failedUploadCount > 0) {
    return `${missing} Required image proof did not upload. Try System again to retry upload, or use local proof rules for local-only proof.`;
  }
  return `${missing} Add uploaded evidence before System review, or use local proof rules if the checklist is complete.`;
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
  errorText: {
    color: '#FF5C72',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 11,
    letterSpacing: 0,
    marginTop: 4,
  },
  warningText: {
    color: '#FFD24D',
    fontFamily: 'JetBrainsMono_500Medium',
    fontSize: 10,
    lineHeight: 15,
    marginTop: 6,
  },
  statusText: {
    color: '#FBBF24',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 11,
    letterSpacing: 0,
    marginTop: 6,
  },
});
