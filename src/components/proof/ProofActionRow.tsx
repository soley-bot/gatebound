import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useSystemTheme } from '../app-shell/SystemThemeProvider';

type Props = {
  canSubmit: boolean;
  disabledHint?: string;
  submitLabel?: string;
  onCancel: () => void;
  onSubmit: () => void;
};

export function ProofActionRow({ canSubmit, disabledHint, submitLabel = 'SUBMIT PROOF', onCancel, onSubmit }: Props) {
  const theme = useSystemTheme();
  return (
    <View style={styles.actionStack}>
      {!canSubmit && disabledHint ? (
        <Text style={[styles.disabledHint, { color: theme.textMuted }]}>
          {disabledHint}
        </Text>
      ) : null}
      <Pressable
        onPress={onSubmit}
        disabled={!canSubmit}
        accessibilityRole="button"
        accessibilityLabel={canSubmit ? submitLabel : disabledHint ?? 'Proof submission disabled'}
        accessibilityState={{ disabled: !canSubmit }}
        style={({ pressed }) => [
          styles.primaryButton,
          {
            backgroundColor: theme.accent,
            borderRadius: theme.panelRadius,
          },
          !canSubmit && styles.primaryButtonDisabled,
          pressed && styles.pressed,
        ]}
      >
        <Text style={[styles.primaryButtonText, { color: theme.accentText }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>{submitLabel}</Text>
      </Pressable>
      <Pressable
        onPress={onCancel}
        accessibilityRole="button"
        accessibilityLabel="Not yet, close proof submission"
        style={({ pressed }) => [styles.notYetButton, pressed && styles.pressed]}
      >
        <Text style={[styles.notYetButtonText, { color: theme.textMuted }]}>NOT YET</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  actionStack: {
    marginTop: 10,
    gap: 8,
  },
  disabledHint: {
    fontFamily: 'JetBrainsMono_500Medium',
    fontSize: 10,
    lineHeight: 15,
  },
  primaryButton: {
    minHeight: 44,
    backgroundColor: '#38BDF8',
    paddingVertical: 10,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonDisabled: {
    opacity: 0.4,
  },
  primaryButtonText: {
    color: '#06121F',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 11,
    letterSpacing: 0,
    textAlign: 'center',
  },
  notYetButton: {
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notYetButtonText: {
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 10,
    letterSpacing: 0,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
});
