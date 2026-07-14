import { Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import type { ProofFormModel } from '../../proofPolicy';
import { useSystemTheme } from '../app-shell/SystemThemeProvider';
import type { ProofPhotoMetadata } from './types';

type Props = {
  model: ProofFormModel;
  note: string;
  timerMinutes: string;
  recordedTimerSeconds?: number;
  optionalAttachmentsExpanded: boolean;
  canEdit: boolean;
  canUsePhoto: boolean;
  canUseCamera: boolean;
  photos: ProofPhotoMetadata[];
  maxEvidenceItems: number;
  onNoteChange: (value: string) => void;
  onTimerMinutesChange: (value: string) => void;
  onShowOptionalAttachments: () => void;
  onTakePhoto: () => void;
  onPickPhoto: () => void;
  onRemovePhoto: (id: string) => void;
};

export function ProofDraftPanel({
  model,
  note,
  timerMinutes,
  recordedTimerSeconds,
  optionalAttachmentsExpanded,
  canEdit,
  canUsePhoto,
  canUseCamera,
  photos,
  maxEvidenceItems,
  onNoteChange,
  onTimerMinutesChange,
  onShowOptionalAttachments,
  onTakePhoto,
  onPickPhoto,
  onRemovePhoto,
}: Props) {
  const theme = useSystemTheme();
  const canAttachMore = canEdit && photos.length < maxEvidenceItems;
  const attachmentsVisible = model.showAttachments || optionalAttachmentsExpanded;

  const noteField = model.showNote ? (
    <View style={styles.field}>
      <Text style={[styles.fieldLabel, { color: theme.text }]}>[ NOTE{model.noteRequired ? '' : ' / OPTIONAL'} ]</Text>
      <TextInput
        value={note}
        onChangeText={onNoteChange}
        editable={canEdit}
        multiline
        numberOfLines={3}
        accessibilityLabel={model.noteRequired ? 'Required proof note' : 'Optional proof note'}
        placeholder={model.noteRequired ? 'What did you finish?' : 'Add context if useful'}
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
    </View>
  ) : null;

  const timerField = model.showTimer ? (
    <View style={styles.field}>
      <Text style={[styles.fieldLabel, { color: theme.text }]}>[ TIME ]</Text>
      {model.showRecordedTimer ? (
        <View style={[styles.recordedTime, { borderColor: theme.accentSoft, backgroundColor: theme.surface, borderRadius: theme.panelRadius }]}>
          <Text style={[styles.recordedTimeValue, { color: theme.text }]}>{formatDuration(recordedTimerSeconds)}</Text>
          <Text style={[styles.helper, { color: theme.textMuted }]}>RECORDED BY GATEBOUND</Text>
        </View>
      ) : model.showManualTimer ? (
        <TextInput
          value={timerMinutes}
          onChangeText={onTimerMinutesChange}
          editable={canEdit}
          keyboardType="decimal-pad"
          accessibilityLabel="Time spent in minutes"
          placeholder="Minutes"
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
      ) : null}
    </View>
  ) : null;

  const attachmentField = attachmentsVisible ? (
    <View style={styles.field}>
      <Text style={[styles.fieldLabel, { color: theme.text }]}>[ SCREENSHOT OR PHOTO{model.showAttachments ? '' : ' / OPTIONAL'} ]</Text>
      {canUsePhoto ? (
        <View style={styles.photoActions}>
          <Pressable
            onPress={onTakePhoto}
            disabled={!canAttachMore || !canUseCamera}
            accessibilityRole="button"
            accessibilityLabel="Take proof photo"
            style={({ pressed }) => [
              styles.ghostButton,
              styles.photoButton,
              { borderColor: theme.accentSoft, backgroundColor: theme.surface, borderRadius: theme.panelRadius },
              (!canAttachMore || !canUseCamera) && styles.disabledButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.ghostButtonText, { color: theme.text }]}>CAMERA</Text>
          </Pressable>
          <Pressable
            onPress={onPickPhoto}
            disabled={!canAttachMore}
            accessibilityRole="button"
            accessibilityLabel="Choose proof image"
            style={({ pressed }) => [
              styles.ghostButton,
              styles.photoButton,
              { borderColor: theme.accentSoft, backgroundColor: theme.surface, borderRadius: theme.panelRadius },
              !canAttachMore && styles.disabledButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.ghostButtonText, { color: theme.text }]}>GALLERY</Text>
          </Pressable>
        </View>
      ) : (
        <Text style={[styles.helper, { color: theme.textMuted }]}>IMAGE PICKER UNAVAILABLE</Text>
      )}
      {photos.length > 0 ? (
        <View style={styles.evidenceList}>
          {photos.map((photo) => (
            <View
              key={photo.id}
              style={[styles.evidenceRow, { borderColor: theme.accentSoft, backgroundColor: theme.surface, borderRadius: theme.panelRadius }]}
            >
              <Image source={{ uri: photo.local_uri }} style={styles.evidenceThumb} />
              <View style={styles.evidenceBody}>
                <Text style={[styles.evidenceLabel, { color: theme.text }]}>{getEvidenceStatusLabel(photo)}</Text>
              </View>
              <Pressable
                onPress={() => onRemovePhoto(photo.id)}
                disabled={!canEdit}
                accessibilityRole="button"
                accessibilityLabel="Remove proof image"
                style={({ pressed }) => [styles.removeAction, pressed && styles.pressed]}
              >
                <Text style={[styles.removeActionText, { color: theme.textMuted }]}>REMOVE</Text>
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  ) : null;

  return (
    <>
      {model.attachmentsPrimary ? attachmentField : null}
      {noteField}
      {timerField}
      {!model.attachmentsPrimary ? attachmentField : null}
      {model.canAddOptionalAttachment && !optionalAttachmentsExpanded ? (
        <Pressable
          onPress={onShowOptionalAttachments}
          accessibilityRole="button"
          accessibilityLabel="Add optional screenshot or photo"
          style={({ pressed }) => [styles.optionalAction, pressed && styles.pressed]}
        >
          <Text style={[styles.optionalActionText, { color: theme.textMuted }]}>+ ADD SCREENSHOT OR PHOTO</Text>
        </Pressable>
      ) : null}
    </>
  );
}

function getEvidenceStatusLabel(photo: ProofPhotoMetadata) {
  if (photo.upload_status === 'uploaded') return 'SYNCED';
  if (photo.upload_status === 'uploading') return 'SYNCING';
  return 'SAVED';
}

function formatDuration(seconds?: number) {
  const minutes = Math.max(1, Math.round(Number(seconds) / 60));
  return `${minutes} MIN`;
}

const styles = StyleSheet.create({
  field: { gap: 6, marginTop: 4 },
  fieldLabel: { fontFamily: 'JetBrainsMono_700Bold', fontSize: 11, fontWeight: '800' },
  input: { borderWidth: 1, fontFamily: 'JetBrainsMono_400Regular', fontSize: 13, paddingHorizontal: 12, paddingVertical: 10 },
  inputMulti: { minHeight: 72, textAlignVertical: 'top' },
  helper: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 9 },
  recordedTime: { borderWidth: 1, padding: 12, gap: 3 },
  recordedTimeValue: { fontFamily: 'ChakraPetch_700Bold', fontSize: 18, fontWeight: '900' },
  photoActions: { flexDirection: 'row', gap: 8 },
  photoButton: { flex: 1 },
  ghostButton: { borderWidth: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  ghostButtonText: { fontFamily: 'JetBrainsMono_700Bold', fontSize: 11 },
  disabledButton: { opacity: 0.42 },
  evidenceList: { gap: 7, marginTop: 2 },
  evidenceRow: { borderWidth: 1, minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 9, padding: 7 },
  evidenceThumb: { width: 40, height: 40 },
  evidenceBody: { flex: 1 },
  evidenceLabel: { fontFamily: 'JetBrainsMono_700Bold', fontSize: 10 },
  removeAction: { minHeight: 36, justifyContent: 'center', paddingHorizontal: 5 },
  removeActionText: { fontFamily: 'JetBrainsMono_700Bold', fontSize: 9 },
  optionalAction: { minHeight: 40, justifyContent: 'center', paddingVertical: 8 },
  optionalActionText: { fontFamily: 'JetBrainsMono_700Bold', fontSize: 10 },
  pressed: { opacity: 0.7 },
});
