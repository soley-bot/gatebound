import { StyleSheet, Text, View } from 'react-native';

import type { ProofQuality } from '../../proofReview';
import type { ProofDecision } from '../../system';
import { ProofStatusPill, proofStatusMeta } from './ProofStatus';

type Props = {
  decision?: ProofDecision;
  quality?: ProofQuality;
  suggestedNextProof?: string;
  lastNote?: string;
  compact?: boolean;
};

export function ProofStateCallout({
  decision,
  quality,
  suggestedNextProof,
  lastNote,
  compact = false,
}: Props) {
  const meta = proofStatusMeta({ decision, quality });
  const toneStyle = toneStyles[meta.tone];
  const guidance = suggestedNextProof ?? meta.guidance;

  return (
    <View style={[styles.callout, toneStyle.callout, compact && styles.calloutCompact]}>
      <ProofStatusPill decision={decision} quality={quality} />
      <Text style={[styles.guidance, toneStyle.guidance]} numberOfLines={compact ? 2 : 4}>
        {guidance}
      </Text>
      {lastNote && !compact ? (
        <Text style={styles.lastNote} numberOfLines={3}>
          LAST NOTE / {lastNote}
        </Text>
      ) : null}
    </View>
  );
}

const toneStyles = {
  success: {
    callout: {
      borderColor: 'rgba(91, 255, 160, 0.42)',
      backgroundColor: 'rgba(20, 83, 45, 0.16)',
    },
    guidance: {
      color: 'rgba(187, 247, 208, 0.86)',
    },
  },
  warning: {
    callout: {
      borderColor: 'rgba(251, 191, 36, 0.42)',
      backgroundColor: 'rgba(251, 191, 36, 0.08)',
    },
    guidance: {
      color: 'rgba(253, 230, 138, 0.9)',
    },
  },
  danger: {
    callout: {
      borderColor: 'rgba(255, 92, 114, 0.46)',
      backgroundColor: 'rgba(127, 29, 29, 0.18)',
    },
    guidance: {
      color: 'rgba(254, 202, 202, 0.9)',
    },
  },
  muted: {
    callout: {
      borderColor: 'rgba(125, 211, 252, 0.22)',
      backgroundColor: 'rgba(7, 24, 48, 0.5)',
    },
    guidance: {
      color: 'rgba(219, 243, 255, 0.64)',
    },
  },
};

const styles = StyleSheet.create({
  callout: {
    borderWidth: 1,
    gap: 7,
    padding: 10,
  },
  calloutCompact: {
    padding: 8,
  },
  guidance: {
    fontFamily: 'JetBrainsMono_400Regular',
    fontSize: 11,
    lineHeight: 16,
  },
  lastNote: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(219, 243, 255, 0.14)',
    color: 'rgba(219, 243, 255, 0.62)',
    fontFamily: 'JetBrainsMono_400Regular',
    fontSize: 10,
    lineHeight: 15,
    paddingTop: 7,
  },
});
