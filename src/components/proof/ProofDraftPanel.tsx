import { Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { useSystemTheme } from '../app-shell/SystemThemeProvider';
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
  photos: ProofPhotoMetadata[];
  maxEvidenceItems: number;
  onNoteChange: (value: string) => void;
  onTimerMinutesChange: (value: string) => void;
  onTakePhoto: () => void;
  onPickPhoto: () => void;
  onRemovePhoto: (id: string) => void;
  onRetryPhoto: (id: string) => void;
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
  photos,
  maxEvidenceItems,
  onNoteChange,
  onTimerMinutesChange,
  onTakePhoto,
  onPickPhoto,
  onRemovePhoto,
  onRetryPhoto,
}: Props) {
  const theme = useSystemTheme();
  const canAttachMore = canEdit && photos.length < maxEvidenceItems;

  return (
    <>
      <View style={[styles.templateBox, { borderColor: theme.secondarySoft, backgroundColor: theme.secondarySoft, borderRadius: theme.panelRadius }]}>
        <Text style={[styles.templateTitle, { color: theme.secondary }]}>{guideTitle}</Text>
        {guideLines.map((line) => (
          <Text key={line} style={[styles.templateLine, { color: theme.textMuted }]}>
            {line}
          </Text>
        ))}
      </View>

      <View style={styles.field}>
        <Text style={[styles.fieldLabel, { color: theme.text }]}>[ NOTE ]</Text>
        <TextInput
          value={note}
          onChangeText={onNoteChange}
          editable={canEdit}
          multiline
          numberOfLines={4}
          placeholder="Describe how you completed it..."
          placeholderTextColor={theme.textMuted}
          style={[
            styles.input,
            styles.inputMulti,
            {
              borderColor: theme.accentSoft,
              backgroundColor: theme.surface,
              color: theme.text,
              borderRadius: theme.panelRadius,
            },
          ]}
        />
        <Text style={[styles.helper, { color: theme.textMuted }]}>
          {hasPrefilledRetry ? 'Last proof note prefilled. Edit the weak part, then retry. ' : ''}
          {note.trim().length}/{noteMinimumChars} characters
        </Text>
      </View>

      <View style={styles.field}>
        <Text style={[styles.fieldLabel, { color: theme.text }]}>Time spent (minutes)</Text>
        <TextInput
          value={timerMinutes}
          onChangeText={onTimerMinutesChange}
          editable={canEdit}
          keyboardType="decimal-pad"
          placeholder="Example: 25"
          placeholderTextColor={theme.textMuted}
          style={[
            styles.input,
            {
              borderColor: theme.accentSoft,
              backgroundColor: theme.surface,
              color: theme.text,
              borderRadius: theme.panelRadius,
            },
          ]}
        />
        <Text style={[styles.helper, { color: theme.textMuted }]}>Add minutes when the checklist asks for timer proof.</Text>
      </View>

      <View style={styles.field}>
        <View style={styles.evidenceHeader}>
          <Text style={[styles.fieldLabel, { color: theme.text }]}>[ EVIDENCE ]</Text>
          <Text style={[styles.evidenceCount, { color: theme.secondary }]}>{photos.length}/{maxEvidenceItems}</Text>
        </View>
        {canUsePhoto ? (
          <View style={styles.photoActions}>
            <Pressable
              onPress={onTakePhoto}
              disabled={!canAttachMore || !canUseCamera}
              style={({ pressed }) => [
                styles.ghostButton,
                styles.photoButton,
                {
                  borderColor: theme.accentSoft,
                  backgroundColor: theme.surface,
                  borderRadius: theme.panelRadius,
                },
                (!canAttachMore || !canUseCamera) && styles.disabledButton,
                pressed && styles.pressed,
              ]}
            >
              <Text style={[styles.ghostButtonText, { color: theme.text }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
                CAMERA
              </Text>
            </Pressable>
            <Pressable
              onPress={onPickPhoto}
              disabled={!canAttachMore}
              style={({ pressed }) => [
                styles.ghostButton,
                styles.photoButton,
                {
                  borderColor: theme.accentSoft,
                  backgroundColor: theme.surface,
                  borderRadius: theme.panelRadius,
                },
                !canAttachMore && styles.disabledButton,
                pressed && styles.pressed,
              ]}
            >
              <Text style={[styles.ghostButtonText, { color: theme.text }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
                GALLERY
              </Text>
            </Pressable>
          </View>
        ) : (
          <View style={[styles.lockedAttachment, { borderColor: theme.accentSoft, borderRadius: theme.panelRadius }]}>
            <Text style={[styles.lockedText, { color: theme.text }]}>PHOTO UPLOAD LOCKED</Text>
            <Text style={[styles.lockedSub, { color: theme.textMuted }]}>Install expo-image-picker</Text>
          </View>
        )}
        <Text style={[styles.helper, { color: theme.textMuted }]}>
          Attach up to {maxEvidenceItems} local images. Uploaded images are private proof files.
        </Text>
        {photos.length > 0 ? (
          <View style={styles.evidenceList}>
            {photos.map((photo, index) => (
              <View
                key={photo.id}
                style={[
                  styles.evidenceRow,
                  {
                    borderColor: theme.accentSoft,
                    backgroundColor: theme.surface,
                    borderRadius: theme.panelRadius,
                  },
                ]}
              >
                {photo.local_uri ? (
                  <Image source={{ uri: photo.local_uri }} style={styles.evidenceThumb} />
                ) : (
                  <View style={[styles.evidenceThumbFallback, { borderColor: theme.accentSoft, backgroundColor: theme.surfaceStrong, borderRadius: theme.panelRadius }]}>
                    <Text style={[styles.evidenceThumbText, { color: theme.text }]}>{index + 1}</Text>
                  </View>
                )}
                <View style={styles.evidenceBody}>
                  <Text style={[styles.evidenceLabel, { color: theme.text }]} numberOfLines={1}>
                    {photo.source.toUpperCase()} / {getEvidenceStatusLabel(photo)}
                  </Text>
                  <Text style={[styles.evidenceMeta, { color: theme.textMuted }]} numberOfLines={1}>
                    {photo.storage_path ? 'Uploaded proof object' : photo.local_only ? 'Local on this phone' : 'Waiting for upload'}
                  </Text>
                  {photo.upload_error ? <Text style={styles.evidenceError} numberOfLines={1}>{photo.upload_error}</Text> : null}
                </View>
                {photo.upload_status === 'failed' ? (
                  <Pressable
                    onPress={() => onRetryPhoto(photo.id)}
                    disabled={!canEdit}
                    style={({ pressed }) => [styles.evidenceAction, { borderColor: theme.accentSoft, borderRadius: theme.panelRadius }, pressed && styles.pressed]}
                  >
                    <Text style={[styles.evidenceActionText, { color: theme.text }]}>RETRY</Text>
                  </Pressable>
                ) : null}
                <Pressable
                  onPress={() => onRemovePhoto(photo.id)}
                  disabled={!canEdit}
                  style={({ pressed }) => [styles.evidenceAction, { borderColor: theme.accentSoft, borderRadius: theme.panelRadius }, pressed && styles.pressed]}
                >
                  <Text style={[styles.evidenceActionText, { color: theme.text }]}>REMOVE</Text>
                </Pressable>
              </View>
            ))}
          </View>
        ) : null}
      </View>
    </>
  );
}

function getEvidenceStatusLabel(photo: ProofPhotoMetadata) {
  if (photo.upload_status === 'uploaded') return 'UPLOADED';
  if (photo.upload_status === 'uploading') return 'UPLOADING';
  if (photo.upload_status === 'failed') return 'UPLOAD FAILED';
  return 'LOCAL';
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
  evidenceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  evidenceCount: {
    color: '#FDE68A',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 10,
    letterSpacing: 0,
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
  disabledButton: {
    opacity: 0.46,
  },
  evidenceList: {
    gap: 7,
    marginTop: 4,
  },
  evidenceRow: {
    borderWidth: 1,
    borderColor: 'rgba(125, 211, 252, 0.22)',
    backgroundColor: 'rgba(2, 10, 24, 0.5)',
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 7,
  },
  evidenceThumb: {
    width: 40,
    height: 40,
    backgroundColor: 'rgba(7, 24, 48, 0.9)',
  },
  evidenceThumbFallback: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(125, 211, 252, 0.32)',
    backgroundColor: 'rgba(7, 24, 48, 0.9)',
  },
  evidenceThumbText: {
    color: '#BAE6FD',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 12,
  },
  evidenceBody: {
    flex: 1,
    minWidth: 0,
  },
  evidenceLabel: {
    color: '#DBF3FF',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 10,
  },
  evidenceMeta: {
    marginTop: 2,
    color: 'rgba(186, 230, 253, 0.52)',
    fontFamily: 'JetBrainsMono_400Regular',
    fontSize: 9,
  },
  evidenceError: {
    marginTop: 2,
    color: '#FF5C72',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 9,
  },
  evidenceAction: {
    minHeight: 30,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(125, 211, 252, 0.26)',
    paddingHorizontal: 7,
  },
  evidenceActionText: {
    color: '#BAE6FD',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 8,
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
