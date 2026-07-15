import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { useSystemTheme } from '../app-shell/SystemThemeProvider';

export function DeclarationProofForm({
  title,
  instruction,
  note,
  canSubmit,
  busy,
  error,
  onNoteChange,
  onSubmit,
}: {
  title: string;
  instruction: string;
  note: string;
  canSubmit: boolean;
  busy: boolean;
  error?: string | null;
  onNoteChange: (value: string) => void;
  onSubmit: () => void;
}) {
  const theme = useSystemTheme();

  return (
    <View style={styles.container}>
      <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
      <Text style={[styles.instruction, { color: theme.textMuted }]}>{instruction}</Text>
      <TextInput
        value={note}
        onChangeText={onNoteChange}
        editable={!busy}
        multiline
        numberOfLines={3}
        accessibilityLabel="Declare your Gate"
        placeholder="I want to..."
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
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
      <Pressable
        onPress={onSubmit}
        disabled={!canSubmit || busy}
        accessibilityRole="button"
        accessibilityLabel="Declare my Gate"
        accessibilityState={{ disabled: !canSubmit || busy }}
        style={({ pressed }) => [
          styles.button,
          { backgroundColor: theme.accent, borderRadius: theme.panelRadius },
          (!canSubmit || busy) && styles.disabled,
          pressed && styles.pressed,
        ]}
      >
        <Text style={[styles.buttonText, { color: theme.accentText }]}>{busy ? 'DECLARING...' : 'DECLARE MY GATE'}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  title: { fontFamily: 'ChakraPetch_700Bold', fontSize: 20, fontWeight: '900' },
  instruction: { fontFamily: 'JetBrainsMono_400Regular', fontSize: 12, lineHeight: 18 },
  input: { minHeight: 82, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10, textAlignVertical: 'top', fontFamily: 'JetBrainsMono_400Regular', fontSize: 13 },
  errorText: { color: '#FF7A8B', fontFamily: 'JetBrainsMono_700Bold', fontSize: 10, lineHeight: 15 },
  button: { minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  buttonText: { fontFamily: 'JetBrainsMono_700Bold', fontSize: 12, textAlign: 'center' },
  disabled: { opacity: 0.4 },
  pressed: { opacity: 0.72 },
});
