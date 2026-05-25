import { Pressable, StyleSheet, Text, View } from 'react-native';

type Props = {
  message: string;
  canRetrySystem: boolean;
  onRetrySystem: () => void;
  onLocalAccept: () => void;
};

export function ProofFallbackPanel({
  message,
  canRetrySystem,
  onRetrySystem,
  onLocalAccept,
}: Props) {
  return (
    <View style={styles.fallbackBlock}>
      <Text style={styles.fallbackTitle}>System check unavailable</Text>
      <Text style={styles.fallbackCopy}>{message}</Text>
      <Text style={styles.fallbackCopy}>
        Local rules only pass when the checklist is complete, and the result is marked weak until System review works.
      </Text>
      <View style={styles.fallbackActions}>
        <Pressable
          onPress={onRetrySystem}
          disabled={!canRetrySystem}
          style={({ pressed }) => [styles.secondaryButton, !canRetrySystem && styles.buttonDisabled, pressed && styles.pressed]}
        >
          <Text style={styles.secondaryButtonText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.68}>
            TRY SYSTEM AGAIN
          </Text>
        </Pressable>
        <Pressable
          onPress={onLocalAccept}
          style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
        >
          <Text style={styles.primaryButtonText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.68}>
            LOCAL RULE CHECK
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fallbackBlock: {
    marginTop: 6,
    gap: 7,
    borderWidth: 1,
    borderColor: 'rgba(255, 92, 114, 0.44)',
    backgroundColor: 'rgba(127, 29, 29, 0.18)',
    padding: 10,
  },
  fallbackTitle: {
    color: '#FECACA',
    fontFamily: 'ChakraPetch_700Bold',
    fontSize: 13,
    fontWeight: '900',
  },
  fallbackCopy: {
    color: 'rgba(254, 202, 202, 0.86)',
    fontFamily: 'JetBrainsMono_400Regular',
    fontSize: 11,
    lineHeight: 16,
  },
  fallbackActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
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
  secondaryButton: {
    flex: 1,
    minHeight: 44,
    borderWidth: 1,
    borderColor: 'rgba(125, 211, 252, 0.45)',
    backgroundColor: 'rgba(14, 165, 233, 0.12)',
    paddingVertical: 10,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonDisabled: {
    opacity: 0.45,
  },
  primaryButtonText: {
    color: '#06121F',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 11,
    letterSpacing: 0,
    textAlign: 'center',
  },
  secondaryButtonText: {
    color: '#BAE6FD',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 10,
    letterSpacing: 0,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
});
