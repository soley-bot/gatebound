import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import type { ProofPhotoMetadata } from './types';

type Props = {
  note: string;
  timerMinutes: string;
  guideTitle: string;
  guideLines: string[];
  noteMinimumChars: number;
  hasPrefilledRetry: boolean;
  canEdit: boolean;
  canUsePhoto: boolean;
  canUseCamera: boolean;
  photo: ProofPhotoMetadata | null;
  onNoteChange: (value: string) => void;
  onTimerMinutesChange: (value: string) => void;
  onTakePhoto: () => void;
  onPickPhoto: () => void;
};

export function ProofDraftPanel({
  note,
  timerMinutes,
  guideTitle,
  guideLines,
  noteMinimumChars,
  hasPrefilledRetry,
  canEdit,
  canUsePhoto,
  canUseCamera,
  photo,
  onNoteChange,
  onTimerMinutesChange,
  onTakePhoto,
  onPickPhoto,
}: Props) {
  return (
    <>
      <View style={styles.templateBox}>
        <Text style={styles.templateTitle}>{guideTitle}</Text>
        {guideLines.map((line) => (
          <Text key={line} style={styles.templateLine}>
            {line}
          </Text>
        ))}
      </View>

      <View style={styles.field}>
        <Text style={styles.fieldLabel}>[ NOTE ]</Text>
        <TextInput
          value={note}
          onChangeText={onNoteChange}
          editable={canEdit}
          multiline
          numberOfLines={4}
          placeholder="Describe how you completed it..."
          placeholderTextColor="rgba(186, 230, 253, 0.36)"
          style={[styles.input, styles.inputMulti]}
        />
        <Text style={styles.helper}>
          {hasPrefilledRetry ? 'Last proof note prefilled. Edit the weak part, then retry. ' : ''}
          {note.trim().length}/{noteMinimumChars} characters
        </Text>
      </View>

      <View style={styles.field}>
        <Text style={styles.fieldLabel}>Time spent (minutes)</Text>
        <TextInput
          value={timerMinutes}
          onChangeText={onTimerMinutesChange}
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
        {canUsePhoto ? (
          <View style={styles.photoActions}>
            <Pressable
              onPress={onTakePhoto}
              disabled={!canEdit || !canUseCamera}
              style={({ pressed }) => [styles.ghostButton, styles.photoButton, pressed && styles.pressed]}
            >
              <Text style={styles.ghostButtonText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
                CAMERA
              </Text>
            </Pressable>
            <Pressable
              onPress={onPickPhoto}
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
  );
}

const styles = StyleSheet.create({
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
    letterSpacing: 0,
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
    letterSpacing: 0,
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
    letterSpacing: 0,
  },
  photoActions: {
    flexDirection: 'row',
    gap: 8,
  },
  photoButton: {
    flex: 1,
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
    letterSpacing: 0,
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
    letterSpacing: 0,
  },
  lockedSub: {
    color: 'rgba(219, 243, 255, 0.5)',
    fontFamily: 'JetBrainsMono_400Regular',
    fontSize: 10,
    letterSpacing: 0,
  },
  pressed: {
    opacity: 0.7,
  },
});
