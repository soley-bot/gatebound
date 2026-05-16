import { useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View, StyleSheet } from 'react-native';
import { syncReviewProof } from '../sync';
import { uploadProofPhoto } from '../backend';

type Decision = 'accepted' | 'rejected' | 'needs_more_evidence';

type Props = {
  questId: string;
  questTitle: string;
  verificationRequirements: string;
  onSubmitted: (result: { decision: Decision; reasoning: string }) => void;
  onCancel: () => void;
};

type Picker = {
  launchImageLibraryAsync: (opts?: any) => Promise<any>;
  requestMediaLibraryPermissionsAsync?: () => Promise<any>;
};

function loadPicker(): Picker | null {
  try {
    const mod = require('expo-image-picker');
    if (mod && typeof mod.launchImageLibraryAsync === 'function') return mod;
    return null;
  } catch {
    return null;
  }
}

export default function ProofForm({ questId, questTitle, verificationRequirements, onSubmitted, onCancel }: Props) {
  const [note, setNote] = useState('');
  const [timerSeconds, setTimerSeconds] = useState('');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [picker] = useState<Picker | null>(() => loadPicker());
  const [phase, setPhase] = useState<'idle' | 'uploading' | 'submitting' | 'done' | 'fallback'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ decision: Decision; reasoning: string } | null>(null);

  const canSubmit = note.trim().length >= 10 && phase === 'idle';

  useEffect(() => {
    if (result && result.decision === 'accepted') {
      const t = setTimeout(() => onSubmitted(result), 1500);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [result, onSubmitted]);

  async function handlePickPhoto() {
    if (!picker) return;
    try {
      if (picker.requestMediaLibraryPermissionsAsync) {
        const perm = await picker.requestMediaLibraryPermissionsAsync();
        if (perm && perm.status && perm.status !== 'granted') {
          setError('PHOTO PERMISSION DENIED');
          return;
        }
      }
      const res = await picker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
      if (res && !res.canceled) {
        const uri = res.assets && res.assets[0] ? res.assets[0].uri : res.uri;
        if (uri) setPhotoUri(uri);
      }
    } catch (e: any) {
      setError('PHOTO PICK FAILED');
    }
  }

  async function handleSubmit() {
    setError(null);
    let photoPath: string | undefined;
    if (photoUri) {
      setPhase('uploading');
      try {
        const upload = await uploadProofPhoto(photoUri, questId);
        if (upload.error || !upload.path) {
          setError(`UPLOAD FAILED — ${upload.error ?? 'unknown error'}`);
          setPhase('idle');
          return;
        }
        photoPath = upload.path;
      } catch {
        setError('UPLOAD FAILED — TRANSMISSION ABORTED');
        setPhase('idle');
        return;
      }
    }
    setPhase('submitting');
    const seconds = timerSeconds.trim().length > 0 ? Number(timerSeconds) : undefined;
    let response: { decision: string; reasoning: string; system_log: string } | null = null;
    try {
      response = await syncReviewProof({
        quest_id: questId,
        note: note.trim(),
        photo_path: photoPath,
        timer_seconds: Number.isFinite(seconds as number) ? (seconds as number) : undefined,
      });
    } catch {
      response = null;
    }
    if (!response) {
      setPhase('fallback');
      return;
    }
    setResult({ decision: response.decision as Decision, reasoning: response.reasoning });
    setPhase('done');
  }

  function handleLocalAccept() {
    const fallback = { decision: 'accepted' as Decision, reasoning: 'Local fallback.' };
    setResult(fallback);
    setPhase('done');
  }

  function handleAcknowledge() {
    if (result) onSubmitted(result);
  }

  const decisionColor = result
    ? result.decision === 'accepted'
      ? '#5BFFA0'
      : result.decision === 'rejected'
      ? '#FF5C72'
      : '#FBBF24'
    : '#DBF3FF';

  const decisionLabel = result
    ? result.decision === 'accepted'
      ? '[ ACCEPTED ]'
      : result.decision === 'rejected'
      ? '[ REJECTED ]'
      : '[ NEEDS MORE EVIDENCE ]'
    : '';

  return (
    <View style={styles.panel}>
      <Text style={styles.bracketLabel}>[ PROOF / SUBMISSION ]</Text>
      <Text style={styles.panelTitle}>{questTitle}</Text>
      <Text style={styles.requirements} numberOfLines={3}>{verificationRequirements}</Text>

      <View style={styles.field}>
        <Text style={styles.fieldLabel}>[ PROOF NOTE ]</Text>
        <TextInput
          value={note}
          onChangeText={setNote}
          editable={phase === 'idle'}
          multiline
          numberOfLines={4}
          placeholder="Describe how you completed it..."
          placeholderTextColor="rgba(186, 230, 253, 0.36)"
          style={[styles.input, styles.inputMulti]}
        />
        <Text style={styles.helper}>{note.trim().length}/10 MIN</Text>
      </View>

      <View style={styles.field}>
        <Text style={styles.fieldLabel}>[ TIMER SECONDS ]</Text>
        <TextInput
          value={timerSeconds}
          onChangeText={(v) => setTimerSeconds(v.replace(/[^0-9]/g, ''))}
          editable={phase === 'idle'}
          keyboardType="numeric"
          placeholder="optional"
          placeholderTextColor="rgba(186, 230, 253, 0.36)"
          style={styles.input}
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.fieldLabel}>[ PHOTO EVIDENCE ]</Text>
        {picker ? (
          <Pressable
            onPress={handlePickPhoto}
            disabled={phase !== 'idle'}
            style={({ pressed }) => [styles.ghostButton, pressed && styles.pressed]}
          >
            <Text style={styles.ghostButtonText}>
              {photoUri ? '[ PHOTO ATTACHED — TAP TO REPLACE ]' : '[ ATTACH PHOTO ]'}
            </Text>
          </Pressable>
        ) : (
          <View style={styles.lockedAttachment}>
            <Text style={styles.lockedText}>PHOTO ATTACHMENT — LOCKED</Text>
            <Text style={styles.lockedSub}>Install expo-image-picker</Text>
          </View>
        )}
        {photoUri ? <Text style={styles.helper} numberOfLines={1}>{photoUri}</Text> : null}
      </View>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      {phase === 'uploading' ? <Text style={styles.statusText}>UPLOADING...</Text> : null}
      {phase === 'submitting' ? <Text style={styles.statusText}>TRANSMITTING TO SYSTEM...</Text> : null}

      {phase === 'fallback' ? (
        <View style={styles.fallbackBlock}>
          <Text style={styles.errorText}>REMOTE SYSTEM FAILED — accept locally?</Text>
          <Pressable
            onPress={handleLocalAccept}
            style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
          >
            <Text style={styles.primaryButtonText}>[ MARK COMPLETE LOCALLY ]</Text>
          </Pressable>
        </View>
      ) : null}

      {result ? (
        <View style={[styles.resultBlock, { borderColor: decisionColor }]}>
          <Text style={[styles.resultLabel, { color: decisionColor }]}>{decisionLabel}</Text>
          <Text style={styles.resultReasoning}>{result.reasoning}</Text>
          {result.decision !== 'accepted' ? (
            <Pressable
              onPress={handleAcknowledge}
              style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
            >
              <Text style={styles.primaryButtonText}>[ OK ]</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {phase === 'idle' ? (
        <View style={styles.actionRow}>
          <Pressable
            onPress={onCancel}
            style={({ pressed }) => [styles.dangerButton, pressed && styles.pressed]}
          >
            <Text style={styles.dangerButtonText}>[ ABORT ]</Text>
          </Pressable>
          <Pressable
            onPress={handleSubmit}
            disabled={!canSubmit}
            style={({ pressed }) => [
              styles.primaryButton,
              !canSubmit && styles.primaryButtonDisabled,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.primaryButtonText}>[ TRANSMIT PROOF ]</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    borderWidth: 1,
    borderColor: 'rgba(107, 219, 255, 0.34)',
    backgroundColor: 'rgba(7, 24, 48, 0.84)',
    padding: 16,
    gap: 10,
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
    fontSize: 18,
    fontWeight: '900',
  },
  requirements: {
    color: 'rgba(219, 243, 255, 0.62)',
    fontFamily: 'JetBrainsMono_400Regular',
    fontSize: 12,
    lineHeight: 18,
  },
  field: {
    gap: 6,
    marginTop: 6,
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
    paddingVertical: 10,
  },
  inputMulti: {
    minHeight: 88,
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
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: 'rgba(7, 24, 48, 0.6)',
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
    marginTop: 8,
    gap: 8,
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
  actionRow: {
    marginTop: 14,
    flexDirection: 'row',
    gap: 10,
  },
  primaryButton: {
    flex: 1,
    backgroundColor: '#38BDF8',
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryButtonDisabled: {
    opacity: 0.4,
  },
  primaryButtonText: {
    color: '#06121F',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 12,
    letterSpacing: 1.6,
  },
  dangerButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: 'rgba(252, 165, 165, 0.62)',
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: 'rgba(7, 24, 48, 0.6)',
  },
  dangerButtonText: {
    color: '#FF5C72',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 12,
    letterSpacing: 1.6,
  },
  pressed: {
    opacity: 0.7,
  },
});
