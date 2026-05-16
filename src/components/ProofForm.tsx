import { useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View, StyleSheet } from 'react-native';
import { syncReviewProof } from '../sync';
import { uploadProofPhoto } from '../backend';
import { ProofActionRow } from './proof/ProofActionRow';
import { loadPicker, type Picker } from './proof/picker';

type Decision = 'accepted' | 'rejected' | 'needs_more_evidence';

type Props = {
  questId: string;
  questTitle: string;
  verificationRequirements: string;
  onSubmitted: (result: { decision: Decision; reasoning: string }) => void;
  onCancel: () => void;
};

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
          setError(`UPLOAD FAILED - ${upload.error ?? 'unknown error'}`);
          setPhase('idle');
          return;
        }
        photoPath = upload.path;
      } catch {
        setError('UPLOAD FAILED - PLEASE TRY AGAIN');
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
      <Text style={styles.bracketLabel}>[ SUBMIT / PROOF ]</Text>
      <Text style={styles.panelTitle}>{questTitle}</Text>
      <Text style={styles.requirements} numberOfLines={2}>{verificationRequirements}</Text>

      <View style={styles.field}>
        <Text style={styles.fieldLabel}>[ NOTE ]</Text>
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
        <Text style={styles.fieldLabel}>[ TIMER / SECONDS ]</Text>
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
        <Text style={styles.fieldLabel}>[ PHOTO ]</Text>
        {picker ? (
          <Pressable
            onPress={handlePickPhoto}
            disabled={phase !== 'idle'}
            style={({ pressed }) => [styles.ghostButton, pressed && styles.pressed]}
          >
            <Text style={styles.ghostButtonText}>
              {photoUri ? '[ PHOTO ADDED ]' : '[ ADD PHOTO ]'}
            </Text>
          </Pressable>
        ) : (
          <View style={styles.lockedAttachment}>
            <Text style={styles.lockedText}>PHOTO UPLOAD LOCKED</Text>
            <Text style={styles.lockedSub}>Install expo-image-picker</Text>
          </View>
        )}
        {photoUri ? <Text style={styles.helper} numberOfLines={1}>Ready to submit.</Text> : null}
      </View>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      {phase === 'uploading' ? <Text style={styles.statusText}>UPLOADING...</Text> : null}
      {phase === 'submitting' ? <Text style={styles.statusText}>CHECKING PROOF...</Text> : null}

      {phase === 'fallback' ? (
        <View style={styles.fallbackBlock}>
          <Text style={styles.errorText}>AI CHECK FAILED - mark complete locally?</Text>
          <Pressable
            onPress={handleLocalAccept}
            style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
          >
            <Text style={styles.primaryButtonText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.68}>[ COMPLETE LOCALLY ]</Text>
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
              <Text style={styles.primaryButtonText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>[ OK ]</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {phase === 'idle' ? (
        <ProofActionRow canSubmit={canSubmit} onCancel={onCancel} onSubmit={handleSubmit} />
      ) : null}
    </View>
  );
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
  primaryButton: {
    flex: 1,
    minHeight: 44,
    backgroundColor: '#38BDF8',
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
  pressed: {
    opacity: 0.7,
  },
});
