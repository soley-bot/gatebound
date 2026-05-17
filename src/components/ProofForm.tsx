import { useState } from 'react';
import { Keyboard, Pressable, Text, TextInput, View, StyleSheet } from 'react-native';
import { syncReviewProof } from '../sync';
import { uploadProofPhoto } from '../backend';
import { successHaptic, tapHaptic, warningHaptic } from '../deviceFeedback';
import { ProofActionRow } from './proof/ProofActionRow';
import { loadPicker, type Picker } from './proof/picker';
import { getProofQualityLabel, type ProofQuality } from '../proofReview';

type Decision = 'accepted' | 'rejected' | 'needs_more_evidence';
type ProofQuestPayload = {
  id: string;
  title: string;
  description: string;
  stat_key: string;
  difficulty: string;
  verification_requirements: string[];
};

type Props = {
  questId: string;
  questTitle: string;
  verificationRequirements: string;
  quest?: ProofQuestPayload;
  payload?: unknown;
  onSubmitted: (result: { decision: Decision; reasoning: string }) => void;
  onCancel: () => void;
};

type ProofFormResult = {
  decision: Decision;
  reasoning: string;
  quality?: ProofQuality;
  suggested_next_proof?: string;
};

export default function ProofForm({ questId, questTitle, verificationRequirements, quest, payload, onSubmitted, onCancel }: Props) {
  const [note, setNote] = useState('');
  const [timerMinutes, setTimerMinutes] = useState('');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [picker] = useState<Picker | null>(() => loadPicker());
  const [phase, setPhase] = useState<'idle' | 'uploading' | 'submitting' | 'done' | 'fallback'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ProofFormResult | null>(null);
  const proofRequirements = getProofRequirements(verificationRequirements, quest);
  const proofGuide = getProofGuide(proofRequirements);

  const canEdit = phase === 'idle' || phase === 'fallback';
  const canSubmit = note.trim().length >= 10 && canEdit;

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
        const uri = res.assets && res.assets[0] ? res.assets[0].uri : res.uri;
        if (uri) {
          setPhotoUri(uri);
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
        const uri = res.assets && res.assets[0] ? res.assets[0].uri : res.uri;
        if (uri) {
          setPhotoUri(uri);
          successHaptic();
        }
      }
    } catch {
      setError('CAMERA FAILED');
      warningHaptic();
    }
  }

  async function handleSubmit() {
    Keyboard.dismiss();
    tapHaptic();
    setError(null);
    let photoPath: string | undefined;
    if (photoUri) {
      setPhase('uploading');
      try {
        const upload = await uploadProofPhoto(photoUri, questId);
        if (upload.error || !upload.path) {
          setError(`UPLOAD FAILED - ${upload.error ?? 'unknown error'}`);
          warningHaptic();
          setPhase('idle');
          return;
        }
        photoPath = upload.path;
      } catch {
        setError('UPLOAD FAILED - PLEASE TRY AGAIN');
        warningHaptic();
        setPhase('idle');
        return;
      }
    }
    setPhase('submitting');
    const minutes = timerMinutes.trim().length > 0 ? Number(timerMinutes) : undefined;
    const timerSeconds = Number.isFinite(minutes as number) ? Math.max(0, Math.round((minutes as number) * 60)) : undefined;
    let response: {
      decision: string;
      reasoning: string;
      system_log: string;
      quality?: ProofQuality;
      suggested_next_proof?: string;
      error?: string;
    } | null = null;
    try {
      response = await syncReviewProof({
        quest_id: questId,
        note: note.trim(),
        photo_path: photoPath,
        timer_seconds: timerSeconds,
        quest,
        payload,
      });
    } catch {
      response = null;
    }
    if (!response || response.error) {
      setError(formatProofError(response?.error));
      setPhase('fallback');
      warningHaptic();
      return;
    }
    setResult({
      decision: response.decision as Decision,
      reasoning: response.reasoning,
      quality: response.quality,
      suggested_next_proof: response.suggested_next_proof,
    });
    setPhase('done');
    response.decision === 'accepted' ? successHaptic() : warningHaptic();
  }

  function handleLocalAccept() {
    Keyboard.dismiss();
    tapHaptic();
    const fallback = { decision: 'accepted' as Decision, reasoning: 'Completed locally. Reward granted without AI review.' };
    setResult(fallback);
    setPhase('done');
  }

  function handleAcknowledge() {
    Keyboard.dismiss();
    if (result) onSubmitted(result);
  }

  function handleEditProof() {
    Keyboard.dismiss();
    tapHaptic();
    setResult(null);
    setError(null);
    setPhase('idle');
  }

  function handleCancel() {
    Keyboard.dismiss();
    onCancel();
  }

  function handleRetryAiCheck() {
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
        <Text style={styles.requirementsTitle}>PROOF NEEDED BEFORE SUBMIT</Text>
        {proofRequirements.map((requirement, index) => (
          <Text key={`${requirement}-${index}`} style={styles.requirements}>
            {requirement}
          </Text>
        ))}
      </View>

      {!result ? (
        <>
          <View style={styles.templateBox}>
            <Text style={styles.templateTitle}>{proofGuide.title}</Text>
            {proofGuide.lines.map((line) => (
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
            <Text style={styles.helper}>{note.trim().length}/10 MIN</Text>
          </View>

          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Time spent (minutes, optional)</Text>
            <TextInput
              value={timerMinutes}
              onChangeText={(v) => setTimerMinutes(sanitizeMinutesInput(v))}
              editable={canEdit}
              keyboardType="decimal-pad"
              placeholder="Example: 25"
              placeholderTextColor="rgba(186, 230, 253, 0.36)"
              style={styles.input}
            />
            <Text style={styles.helper}>Optional. Minutes are converted to seconds for review.</Text>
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
            {photoUri ? <Text style={styles.helper} numberOfLines={1}>Photo ready.</Text> : null}
          </View>
        </>
      ) : null}

      {error && phase !== 'fallback' && !result ? <Text style={styles.errorText}>{error}</Text> : null}

      {phase === 'uploading' ? <Text style={styles.statusText}>UPLOADING...</Text> : null}
      {phase === 'submitting' ? <Text style={styles.statusText}>CHECKING PROOF...</Text> : null}

      {phase === 'fallback' && !result ? (
        <View style={styles.fallbackBlock}>
          <Text style={styles.fallbackTitle}>AI check unavailable</Text>
          <Text style={styles.fallbackCopy}>{error ?? 'The proof was saved on this phone. Try again or complete locally.'}</Text>
          <Text style={styles.fallbackCopy}>Complete locally grants the quest reward without AI review.</Text>
          <View style={styles.fallbackActions}>
            <Pressable
              onPress={handleRetryAiCheck}
              disabled={!canSubmit}
              style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}
            >
              <Text style={styles.secondaryButtonText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.68}>TRY AI AGAIN</Text>
            </Pressable>
            <Pressable
              onPress={handleLocalAccept}
              style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
            >
              <Text style={styles.primaryButtonText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.68}>COMPLETE LOCALLY</Text>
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
              style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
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

function formatProofError(error?: string) {
  if (!error) return 'AI check failed. You can try again or complete locally.';
  if (/sign in/i.test(error)) return 'Sign in in Settings to use AI check. You can still complete locally.';
  if (/quota|credits?|prepaid|AI_PROVIDER/i.test(error)) {
    return 'AI credits are exhausted. You can try again later or complete locally now for the quest reward.';
  }
  if (/limit/i.test(error)) return 'Daily AI check limit reached. You can still complete locally.';
  if (/network|fetch|timeout/i.test(error)) return 'Network issue. Try AI again or complete locally.';
  return error.length > 120 ? `${error.slice(0, 117).trim()}...` : error;
}

function getProofRequirements(verificationRequirements: string, quest?: ProofQuestPayload) {
  const rawRequirements = quest?.verification_requirements?.length
    ? quest.verification_requirements
    : verificationRequirements.split(/\n|;|\u2022/);
  const cleaned = rawRequirements.map((requirement) => requirement.trim()).filter(Boolean);
  return cleaned.length > 0 ? cleaned : ['Add a short note, optional photo, and optional time spent before submitting.'];
}

function getProofGuide(requirements: string[]) {
  const joined = requirements.join(' ').toLowerCase();
  if (/\b(timer|focus|work blocks?)\b/.test(joined)) {
    return {
      title: 'FOCUS PROOF TEMPLATE',
      lines: ['Start / end: when the block happened', 'Task: what you focused on', 'Distraction control: what you turned off or avoided'],
    };
  }
  if (/\b(tasks?|times?|time blocks?)\b/.test(joined)) {
    return {
      title: 'HELPER TEMPLATE',
      lines: ['Task: what you did', 'Time: when or how long it took', 'Why realistic: what proves this fits the quest'],
    };
  }
  return {
    title: 'PROOF HELP',
    lines: ['Note: explain what you completed', 'Photo: attach one if it makes the proof clearer', 'Time: add minutes if duration matters'],
  };
}

function sanitizeMinutesInput(value: string) {
  const cleaned = value.replace(/[^0-9.]/g, '');
  const parts = cleaned.split('.');
  if (parts.length <= 1) return cleaned;
  return `${parts[0]}.${parts.slice(1).join('')}`;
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
