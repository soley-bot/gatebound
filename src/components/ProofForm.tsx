import { useEffect, useRef, useState } from 'react';
import { Keyboard, Pressable, Text, TextInput, View, StyleSheet } from 'react-native';
import { syncReviewProof } from '../sync';
import { uploadProofPhoto } from '../backend';
import { successHaptic, tapHaptic, warningHaptic } from '../deviceFeedback';
import { ProofActionRow } from './proof/ProofActionRow';
import { loadPicker, type Picker } from './proof/picker';
import { getProofQualityLabel, type ProofQuality } from '../proofReview';
import { buildProofChecklist, normalizeRequirementText, type ProofChecklistItem } from '../proofRequirements';

type Decision = 'accepted' | 'rejected' | 'needs_more_evidence';
type ProofQuestPayload = {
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

type ProofPhotoMetadata = {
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
  decision: Decision;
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
  const [note, setNote] = useState(initialNote ?? '');
  const [timerMinutes, setTimerMinutes] = useState(formatInitialTimerMinutes(initialTimerSeconds));
  const [photo, setPhoto] = useState<ProofPhotoMetadata | null>(null);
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
    hasPhoto: Boolean(photo),
  });
  const hasPrefilledRetry = Boolean(initialNote?.trim()) || Number.isFinite(initialTimerSeconds);

  useEffect(() => {
    setNote(initialNote ?? '');
    setTimerMinutes(formatInitialTimerMinutes(initialTimerSeconds));
  }, [questId, initialNote, initialTimerSeconds]);

  const canEdit = phase === 'idle' || phase === 'fallback';
  const canSubmit = proofChecklist.canSubmit && canEdit && !submitInFlightRef.current;

  async function handlePickPhoto() {
    if (!picker) return;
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
      const res = await picker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
      if (res && !res.canceled) {
        const selectedPhoto = getPhotoMetadata(res, 'library');
        if (selectedPhoto) {
          setPhoto(selectedPhoto);
          successHaptic();
        }
      }
    } catch (e: any) {
      setError('PHOTO PICK FAILED');
      warningHaptic();
    }
  }

  async function handleTakePhoto() {
    if (!picker?.launchCameraAsync) return;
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
          setPhoto(selectedPhoto);
          successHaptic();
        }
      }
    } catch {
      setError('CAMERA FAILED');
      warningHaptic();
    }
  }

  async function handleSubmit() {
    if (!canSubmit || submitInFlightRef.current) return;
    submitInFlightRef.current = true;
    Keyboard.dismiss();
    tapHaptic();
    setError(null);
    setPhotoUploadError(null);
    let uploadWarning: string | undefined;
    let photoPath: string | undefined;
    if (photo) {
      setPhase('uploading');
      try {
        const upload = await uploadProofPhoto(photo.local_uri, questId);
        if (upload.error || !upload.path) {
          uploadWarning = upload.error ?? 'Photo upload failed.';
          setPhotoUploadError(uploadWarning);
          warningHaptic();
        } else {
          photoPath = upload.path;
        }
      } catch (uploadError) {
        uploadWarning = uploadError instanceof Error ? uploadError.message : 'Photo upload failed.';
        setPhotoUploadError(uploadWarning);
        warningHaptic();
      }
    }
    setPhase('submitting');
    const timerSeconds = currentTimerSeconds;
    const proofNote = note.trim();
    const proofPhoto = buildPhotoResult(photo, photoPath, uploadWarning);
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
        photo_metadata: proofPhoto,
        timer_seconds: timerSeconds,
        client_proof_rules: {
          strictness_label: proofChecklist.strictnessLabel,
          required_missing: proofChecklist.missingRequired,
          checklist: proofChecklist.items.map((item) => ({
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
      decision: response.decision as Decision,
      reasoning: response.reasoning,
      quality: proofQuality,
      suggested_next_proof: response.suggested_next_proof ?? getFallbackSuggestion(proofQuality),
      note: proofNote,
      timer_seconds: timerSeconds,
      has_local_photo: Boolean(proofPhoto),
      photo: proofPhoto,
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
      decision: 'accepted' as Decision,
      reasoning: 'Local proof rules passed. Reward can be granted, but System review will still be stronger.',
      quality: 'accepted_weak' as ProofQuality,
      suggested_next_proof: 'Use System proof check later for stronger feedback and cleaner proof memory.',
      note: note.trim(),
      timer_seconds: currentTimerSeconds,
      has_local_photo: Boolean(photo),
      photo: buildPhotoResult(photo, undefined, photoUploadError ?? undefined),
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
    if (result) onSubmitted(result);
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

  const decisionColor = result
    ? result.decision === 'accepted'
      ? '#5BFFA0'
      : result.decision === 'rejected'
      ? '#FF5C72'
      : '#FBBF24'
    : '#DBF3FF';

  const decisionLabel = result
    ? result.quality
      ? getProofQualityLabel(result.quality)
      : result.decision === 'accepted'
      ? '[ ACCEPTED ]'
      : result.decision === 'rejected'
      ? '[ REJECTED ]'
      : '[ NEEDS MORE PROOF ]'
    : '';

  return (
    <View style={styles.panel}>
      <Text style={styles.bracketLabel}>[ SUBMIT / PROOF ]</Text>
      <Text style={styles.panelTitle}>{questTitle}</Text>
      <View style={styles.requirementsBox}>
        <Text style={styles.requirementsTitle}>PROOF NEEDED / {proofChecklist.strictnessLabel.toUpperCase()}</Text>
        {proofRequirements.map((requirement, index) => (
          <Text key={`${requirement}-${index}`} style={styles.requirements}>
            {requirement}
          </Text>
        ))}
      </View>

      <View style={styles.checklistBox}>
        {proofChecklist.items.map((item) => (
          <ProofChecklistRow key={item.key} item={item} />
        ))}
      </View>
      {!proofChecklist.canSubmit && canEdit ? (
        <Text style={styles.missingProofText}>{proofChecklist.missingRequired[0]}</Text>
      ) : null}

      {!result ? (
        <>
          <View style={styles.templateBox}>
            <Text style={styles.templateTitle}>{proofChecklist.guideTitle}</Text>
            {proofChecklist.guideLines.map((line) => (
              <Text key={line} style={styles.templateLine}>
                {line}
              </Text>
            ))}
          </View>

          <View style={styles.field}>
            <Text style={styles.fieldLabel}>[ NOTE ]</Text>
            <TextInput
              value={note}
              onChangeText={setNote}
              editable={canEdit}
              multiline
              numberOfLines={4}
              placeholder="Describe how you completed it..."
              placeholderTextColor="rgba(186, 230, 253, 0.36)"
              style={[styles.input, styles.inputMulti]}
            />
            <Text style={styles.helper}>
              {hasPrefilledRetry ? 'Last proof note prefilled. Edit the weak part, then retry. ' : ''}
              {note.trim().length}/{proofChecklist.noteMinimumChars} characters
            </Text>
          </View>

          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Time spent (minutes)</Text>
            <TextInput
              value={timerMinutes}
              onChangeText={(v) => setTimerMinutes(sanitizeMinutesInput(v))}
              editable={canEdit}
              keyboardType="decimal-pad"
              placeholder="Example: 25"
              placeholderTextColor="rgba(186, 230, 253, 0.36)"
              style={styles.input}
            />
            <Text style={styles.helper}>Add minutes when the checklist asks for timer proof.</Text>
          </View>

          <View style={styles.field}>
            <Text style={styles.fieldLabel}>[ PHOTO ]</Text>
            {picker ? (
              <View style={styles.photoActions}>
                <Pressable
                  onPress={handleTakePhoto}
                  disabled={!canEdit || !picker.launchCameraAsync}
                  style={({ pressed }) => [styles.ghostButton, styles.photoButton, pressed && styles.pressed]}
                >
                  <Text style={styles.ghostButtonText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
                    CAMERA
                  </Text>
                </Pressable>
                <Pressable
                  onPress={handlePickPhoto}
                  disabled={!canEdit}
                  style={({ pressed }) => [styles.ghostButton, styles.photoButton, pressed && styles.pressed]}
                >
                  <Text style={styles.ghostButtonText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
                    GALLERY
                  </Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.lockedAttachment}>
                <Text style={styles.lockedText}>PHOTO UPLOAD LOCKED</Text>
                <Text style={styles.lockedSub}>Install expo-image-picker</Text>
              </View>
            )}
            {photo ? (
              <Text style={styles.helper} numberOfLines={1}>
                {photo.storage_path ? 'Photo uploaded.' : 'Photo ready locally.'}
              </Text>
            ) : null}
          </View>
        </>
      ) : null}

      {error && phase !== 'fallback' && !result ? <Text style={styles.errorText}>{error}</Text> : null}

      {phase === 'uploading' ? <Text style={styles.statusText}>UPLOADING...</Text> : null}
      {phase === 'submitting' ? <Text style={styles.statusText}>CHECKING PROOF...</Text> : null}

      {phase === 'fallback' && !result ? (
        <View style={styles.fallbackBlock}>
          <Text style={styles.fallbackTitle}>System check unavailable</Text>
          <Text style={styles.fallbackCopy}>{error ?? 'The proof was saved on this phone. Try System again or use local proof rules.'}</Text>
          <Text style={styles.fallbackCopy}>Local rules only pass when the checklist is complete, and the result is marked weak until System review works.</Text>
          <View style={styles.fallbackActions}>
            <Pressable
              onPress={handleRetryAiCheck}
              disabled={!canSubmit}
              style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}
            >
              <Text style={styles.secondaryButtonText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.68}>TRY SYSTEM AGAIN</Text>
            </Pressable>
            <Pressable
              onPress={handleLocalAccept}
              disabled={submitInFlightRef.current}
              style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
            >
              <Text style={styles.primaryButtonText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.68}>LOCAL RULE CHECK</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {result ? (
        <View style={[styles.resultBlock, { borderColor: decisionColor }]}>
          <Text style={[styles.resultLabel, { color: decisionColor }]}>{decisionLabel}</Text>
          <Text style={styles.resultReasoning}>{result.reasoning}</Text>
          {result.suggested_next_proof ? (
            <View style={styles.nextProofBox}>
              <Text style={styles.nextProofLabel}>NEXT PROOF</Text>
              <Text style={styles.nextProofText}>{result.suggested_next_proof}</Text>
            </View>
          ) : null}
          <View style={styles.resultActions}>
            {result.decision !== 'accepted' ? (
              <Pressable
                onPress={handleEditProof}
                style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}
              >
                <Text style={styles.secondaryButtonText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
                  EDIT PROOF
                </Text>
              </Pressable>
            ) : null}
            <Pressable
              onPress={handleAcknowledge}
              disabled={acknowledged}
              style={({ pressed }) => [styles.primaryButton, acknowledged && styles.primaryButtonDisabled, pressed && styles.pressed]}
            >
              <Text style={styles.primaryButtonText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
                {result.decision === 'accepted' ? 'COMPLETE QUEST' : 'CLOSE REVIEW'}
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {phase === 'idle' ? (
        <ProofActionRow canSubmit={canSubmit} onCancel={handleCancel} onSubmit={handleSubmit} />
      ) : null}
    </View>
  );
}

function ProofChecklistRow({ item }: { item: ProofChecklistItem }) {
  const status = item.satisfied ? 'OK' : item.level === 'required' ? 'REQ' : item.level === 'recommended' ? 'REC' : 'OPT';

  return (
    <View style={[styles.checklistRow, item.satisfied && styles.checklistRowDone]}>
      <View style={[styles.checklistBadge, item.satisfied && styles.checklistBadgeDone]}>
        <Text style={[styles.checklistBadgeText, item.satisfied && styles.checklistBadgeTextDone]}>{status}</Text>
      </View>
      <View style={styles.checklistCopy}>
        <Text style={styles.checklistLabel}>{item.label}</Text>
        <Text style={styles.checklistDetail}>{item.detail}</Text>
      </View>
    </View>
  );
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

function getPhotoMetadata(result: any, source: ProofPhotoMetadata['source']): ProofPhotoMetadata | null {
  const asset = result?.assets?.[0] ?? result;
  const uri = typeof asset?.uri === 'string' ? asset.uri : null;
  if (!uri) return null;

  return {
    local_uri: uri,
    uploaded: false,
    local_only: true,
    source,
    picked_at: Date.now(),
    width: typeof asset.width === 'number' ? asset.width : undefined,
    height: typeof asset.height === 'number' ? asset.height : undefined,
    file_name: typeof asset.fileName === 'string' ? asset.fileName : undefined,
    file_size: typeof asset.fileSize === 'number' ? asset.fileSize : undefined,
    mime_type: typeof asset.mimeType === 'string' ? asset.mimeType : undefined,
  };
}

function buildPhotoResult(
  photo: ProofPhotoMetadata | null,
  storagePath?: string,
  uploadError?: string,
): ProofPhotoMetadata | undefined {
  if (!photo) return undefined;

  return {
    ...photo,
    storage_path: storagePath,
    uploaded: Boolean(storagePath),
    local_only: !storagePath,
    upload_error: uploadError,
  };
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
    letterSpacing: 2,
  },
  panelTitle: {
    color: '#DBF3FF',
    fontFamily: 'ChakraPetch_700Bold',
    fontSize: 17,
    fontWeight: '900',
  },
  requirements: {
    color: 'rgba(219, 243, 255, 0.62)',
    fontFamily: 'JetBrainsMono_400Regular',
    fontSize: 11,
    lineHeight: 16,
  },
  requirementsBox: {
    borderWidth: 1,
    borderColor: 'rgba(125, 211, 252, 0.24)',
    backgroundColor: 'rgba(14, 165, 233, 0.08)',
    padding: 10,
    gap: 4,
  },
  requirementsTitle: {
    color: '#BAE6FD',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  checklistBox: {
    gap: 6,
  },
  checklistRow: {
    flexDirection: 'row',
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(125, 211, 252, 0.18)',
    backgroundColor: 'rgba(7, 24, 48, 0.5)',
    padding: 8,
    alignItems: 'flex-start',
  },
  checklistRowDone: {
    borderColor: 'rgba(91, 255, 160, 0.32)',
    backgroundColor: 'rgba(20, 83, 45, 0.18)',
  },
  checklistBadge: {
    minWidth: 34,
    minHeight: 24,
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  checklistBadgeDone: {
    borderColor: 'rgba(91, 255, 160, 0.58)',
    backgroundColor: 'rgba(91, 255, 160, 0.12)',
  },
  checklistBadgeText: {
    color: '#FDE68A',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 9,
    letterSpacing: 0.8,
  },
  checklistBadgeTextDone: {
    color: '#5BFFA0',
  },
  checklistCopy: {
    flex: 1,
    gap: 2,
  },
  checklistLabel: {
    color: '#DBF3FF',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 11,
    letterSpacing: 1,
  },
  checklistDetail: {
    color: 'rgba(219, 243, 255, 0.62)',
    fontFamily: 'JetBrainsMono_400Regular',
    fontSize: 10,
    lineHeight: 15,
  },
  missingProofText: {
    color: '#FBBF24',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 10,
    letterSpacing: 1,
    lineHeight: 15,
  },
  templateBox: {
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.26)',
    backgroundColor: 'rgba(251, 191, 36, 0.08)',
    padding: 10,
    gap: 4,
  },
  templateTitle: {
    color: '#FDE68A',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  templateLine: {
    color: 'rgba(253, 230, 138, 0.84)',
    fontFamily: 'JetBrainsMono_400Regular',
    fontSize: 11,
    lineHeight: 16,
  },
  field: {
    gap: 5,
    marginTop: 4,
  },
  fieldLabel: {
    color: '#BAE6FD',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.6,
  },
  input: {
    borderWidth: 1,
    borderColor: 'rgba(125, 211, 252, 0.32)',
    backgroundColor: 'rgba(7, 24, 48, 0.6)',
    color: '#DBF3FF',
    fontFamily: 'JetBrainsMono_400Regular',
    fontSize: 13,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  inputMulti: {
    minHeight: 72,
    textAlignVertical: 'top',
  },
  helper: {
    color: 'rgba(186, 230, 253, 0.5)',
    fontFamily: 'JetBrainsMono_400Regular',
    fontSize: 10,
    letterSpacing: 1,
  },
  ghostButton: {
    borderWidth: 1,
    borderColor: 'rgba(125, 211, 252, 0.32)',
    minHeight: 42,
    paddingVertical: 10,
    alignItems: 'center',
    backgroundColor: 'rgba(7, 24, 48, 0.6)',
  },
  photoActions: {
    flexDirection: 'row',
    gap: 8,
  },
  photoButton: {
    flex: 1,
  },
  ghostButtonText: {
    color: '#BAE6FD',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 11,
    letterSpacing: 1.4,
  },
  lockedAttachment: {
    borderWidth: 1,
    borderColor: 'rgba(125, 211, 252, 0.18)',
    borderStyle: 'dashed',
    paddingVertical: 12,
    paddingHorizontal: 10,
    alignItems: 'center',
    gap: 4,
    opacity: 0.6,
  },
  lockedText: {
    color: '#BAE6FD',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 11,
    letterSpacing: 1.4,
  },
  lockedSub: {
    color: 'rgba(219, 243, 255, 0.5)',
    fontFamily: 'JetBrainsMono_400Regular',
    fontSize: 10,
    letterSpacing: 1,
  },
  errorText: {
    color: '#FF5C72',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 11,
    letterSpacing: 1.2,
    marginTop: 4,
  },
  statusText: {
    color: '#FBBF24',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 11,
    letterSpacing: 1.6,
    marginTop: 6,
  },
  fallbackBlock: {
    marginTop: 6,
    gap: 7,
    borderWidth: 1,
    borderColor: 'rgba(255, 92, 114, 0.44)',
    backgroundColor: 'rgba(127, 29, 29, 0.18)',
    padding: 10,
  },
  fallbackTitle: {
    color: '#FECACA',
    fontFamily: 'ChakraPetch_700Bold',
    fontSize: 13,
    fontWeight: '900',
  },
  fallbackCopy: {
    color: 'rgba(254, 202, 202, 0.86)',
    fontFamily: 'JetBrainsMono_400Regular',
    fontSize: 11,
    lineHeight: 16,
  },
  fallbackActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  resultBlock: {
    marginTop: 10,
    borderWidth: 1,
    padding: 12,
    gap: 8,
    backgroundColor: 'rgba(7, 24, 48, 0.6)',
  },
  resultLabel: {
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 12,
    letterSpacing: 1.8,
  },
  resultReasoning: {
    color: '#DBF3FF',
    fontFamily: 'JetBrainsMono_400Regular',
    fontSize: 12,
    lineHeight: 18,
  },
  nextProofBox: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(107, 219, 255, 0.18)',
    paddingTop: 7,
    gap: 3,
  },
  nextProofLabel: {
    color: '#BAE6FD',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 9,
    letterSpacing: 1.4,
  },
  nextProofText: {
    color: '#FDE68A',
    fontFamily: 'JetBrainsMono_600SemiBold',
    fontSize: 11,
    lineHeight: 16,
  },
  resultActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  primaryButton: {
    flex: 1,
    minHeight: 44,
    backgroundColor: '#38BDF8',
    paddingVertical: 10,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonDisabled: {
    opacity: 0.45,
  },
  secondaryButton: {
    flex: 1,
    minHeight: 44,
    borderWidth: 1,
    borderColor: 'rgba(125, 211, 252, 0.45)',
    backgroundColor: 'rgba(14, 165, 233, 0.12)',
    paddingVertical: 10,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: {
    color: '#06121F',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 11,
    letterSpacing: 1.1,
    textAlign: 'center',
  },
  secondaryButtonText: {
    color: '#BAE6FD',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 10,
    letterSpacing: 1,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
});
