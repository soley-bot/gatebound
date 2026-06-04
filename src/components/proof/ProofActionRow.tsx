import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useSystemTheme } from '../app-shell/SystemThemeProvider';

type Props = {
  canSubmit: boolean;
  onCancel: () => void;
  onSubmit: () => void;
};

export function ProofActionRow({ canSubmit, onCancel, onSubmit }: Props) {
  const theme = useSystemTheme();
  return (
    <View style={styles.actionRow}>
      <Pressable
        onPress={onCancel}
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
  );
}

const styles = StyleSheet.create({
  actionRow: {
    marginTop: 10,
    flexDirection: 'row',
    gap: 10,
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
