import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ProofStatusPill, proofStatusMeta } from './ProofStatus';
import type { ProofFormResult } from './types';

type Props = {
  result: ProofFormResult;
  rewardLabel?: string;
  acknowledged: boolean;
  canClearWeak?: boolean;
  onEditProof: () => void;
  onClearWeak?: () => void;
  onAcknowledge: () => void;
};

export function ProofReviewResultPanel({
  result,
  rewardLabel,
  acknowledged,
  canClearWeak = false,
  onEditProof,
  onClearWeak,
  onAcknowledge,
}: Props) {
  const resultStatus = proofStatusMeta({ decision: result.decision, quality: result.quality });
  const resultBorderColor = getProofStatusColor(resultStatus.tone);
  const accepted = result.decision === 'accepted';

  return (
    <View style={[styles.resultBlock, { borderColor: resultBorderColor }]}>
      <ProofStatusPill decision={result.decision} quality={result.quality} />
      <Text style={styles.resultReasoning}>{result.reasoning}</Text>
      {accepted && rewardLabel ? (
        <View style={styles.rewardBox}>
          <Text style={styles.rewardLabel}>REWARD APPLIED</Text>
          <Text style={styles.rewardValue}>{rewardLabel}</Text>
        </View>
      ) : null}
      {!accepted ? <Text style={styles.resultGuidance}>{resultStatus.guidance}</Text> : null}
      {!accepted && result.suggested_next_proof ? (
        <View style={styles.nextProofBox}>
          <Text style={styles.nextProofLabel}>NEXT PROOF</Text>
          <Text style={styles.nextProofText}>{result.suggested_next_proof}</Text>
        </View>
      ) : null}
      <View style={styles.resultActions}>
        {!accepted ? (
          <Pressable
            onPress={onEditProof}
            style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}
          >
            <Text style={styles.secondaryButtonText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
              EDIT PROOF
            </Text>
          </Pressable>
        ) : null}
        {!accepted && canClearWeak && onClearWeak ? (
          <Pressable
            onPress={onClearWeak}
            accessibilityRole="button"
            accessibilityLabel="Clear quest with weak proof"
            style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}
          >
            <Text style={styles.secondaryButtonText}>CLEAR WITH WEAK PROOF</Text>
          </Pressable>
        ) : null}
        <Pressable
          onPress={onAcknowledge}
          disabled={acknowledged}
          style={({ pressed }) => [styles.primaryButton, acknowledged && styles.primaryButtonDisabled, pressed && styles.pressed]}
        >
          <Text style={styles.primaryButtonText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
            {accepted ? 'CONTINUE' : 'CLOSE REVIEW'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

function getProofStatusColor(tone: ReturnType<typeof proofStatusMeta>['tone']) {
  if (tone === 'success') return '#5BFFA0';
  if (tone === 'danger') return '#FF5C72';
  if (tone === 'warning') return '#FBBF24';
  return '#DBF3FF';
}

const styles = StyleSheet.create({
  resultBlock: {
    marginTop: 10,
    borderWidth: 1,
    padding: 12,
    gap: 8,
    backgroundColor: 'rgba(7, 24, 48, 0.6)',
  },
  resultReasoning: {
    color: '#DBF3FF',
    fontFamily: 'JetBrainsMono_400Regular',
    fontSize: 12,
    lineHeight: 18,
  },
  resultGuidance: {
    color: 'rgba(219, 243, 255, 0.62)',
    fontFamily: 'JetBrainsMono_400Regular',
    fontSize: 11,
    lineHeight: 16,
  },
  rewardBox: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(91, 255, 160, 0.24)',
    paddingTop: 8,
    gap: 3,
  },
  rewardLabel: {
    color: 'rgba(219, 243, 255, 0.62)',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 9,
  },
  rewardValue: {
    color: '#5BFFA0',
    fontFamily: 'ChakraPetch_700Bold',
    fontSize: 18,
    fontWeight: '900',
  },
  nextProofBox: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(107, 219, 255, 0.18)',
    paddingTop: 7,
    gap: 3,
  },
  nextProofLabel: {
    color: '#BAE6FD',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 9,
    letterSpacing: 0,
  },
  nextProofText: {
    color: '#FDE68A',
    fontFamily: 'JetBrainsMono_600SemiBold',
    fontSize: 11,
    lineHeight: 16,
  },
  resultActions: {
    gap: 8,
    marginTop: 4,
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
    opacity: 0.45,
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
