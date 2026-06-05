import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useSystemTheme } from '../app-shell/SystemThemeProvider';

type Props = {
  canSubmit: boolean;
  disabledHint?: string;
  onCancel: () => void;
  onSubmit: () => void;
};

export function ProofActionRow({ canSubmit, disabledHint, onCancel, onSubmit }: Props) {
  const theme = useSystemTheme();
  return (
    <View style={styles.actionStack}>
      {!canSubmit && disabledHint ? (
        <Text style={[styles.disabledHint, { color: theme.textMuted }]}>
          {disabledHint}
        </Text>
      ) : null}
      <View style={styles.actionRow}>
        <Pressable
          onPress={onCancel}
          accessibilityRole="button"
          accessibilityLabel="Cancel proof submission"
          style={({ pressed }) => [
            styles.dangerButton,
            {
              borderColor: theme.danger,
              backgroundColor: theme.surface,
              borderRadius: theme.panelRadius,
            },
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.dangerButtonText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>CANCEL</Text>
        </Pressable>
        <Pressable
          onPress={onSubmit}
          disabled={!canSubmit}
          accessibilityRole="button"
          accessibilityLabel={canSubmit ? 'Submit proof' : disabledHint ?? 'Proof submission disabled'}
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
          <Text style={[styles.primaryButtonText, { color: theme.accentText }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>SUBMIT</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  actionStack: {
    marginTop: 10,
    gap: 8,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  disabledHint: {
    fontFamily: 'JetBrainsMono_500Medium',
    fontSize: 10,
    lineHeight: 15,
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
    opacity: 0.4,
  },
  primaryButtonText: {
    color: '#06121F',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 11,
    letterSpacing: 0,
    textAlign: 'center',
  },
  dangerButton: {
    flex: 1,
    minHeight: 44,
    borderWidth: 1,
    borderColor: 'rgba(252, 165, 165, 0.62)',
    paddingVertical: 10,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(7, 24, 48, 0.6)',
  },
  dangerButtonText: {
    color: '#FF5C72',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 11,
    letterSpacing: 0,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
});
