import { Pressable, StyleSheet, Text, View } from 'react-native';

type Props = {
  canSubmit: boolean;
  onCancel: () => void;
  onSubmit: () => void;
};

export function ProofActionRow({ canSubmit, onCancel, onSubmit }: Props) {
  return (
    <View style={styles.actionRow}>
      <Pressable
        onPress={onCancel}
        style={({ pressed }) => [styles.dangerButton, pressed && styles.pressed]}
      >
        <Text style={styles.dangerButtonText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>[ ABORT ]</Text>
      </Pressable>
      <Pressable
        onPress={onSubmit}
        disabled={!canSubmit}
        style={({ pressed }) => [
          styles.primaryButton,
          !canSubmit && styles.primaryButtonDisabled,
          pressed && styles.pressed,
        ]}
      >
        <Text style={styles.primaryButtonText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>[ TRANSMIT ]</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  actionRow: {
    marginTop: 14,
    flexDirection: 'row',
    gap: 10,
  },
  primaryButton: {
    flex: 1,
    minHeight: 56,
    backgroundColor: '#38BDF8',
    paddingVertical: 12,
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
    letterSpacing: 1.1,
    textAlign: 'center',
  },
  dangerButton: {
    flex: 1,
    minHeight: 56,
    borderWidth: 1,
    borderColor: 'rgba(252, 165, 165, 0.62)',
    paddingVertical: 12,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(7, 24, 48, 0.6)',
  },
  dangerButtonText: {
    color: '#FF5C72',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 11,
    letterSpacing: 1.1,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
});

