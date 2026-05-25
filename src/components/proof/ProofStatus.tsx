import { StyleSheet, Text, View } from 'react-native';

import {
  proofStatusMeta,
  type ProofStatusMeta,
  type ProofStatusTone,
} from '../../proofStatus';
import type { ProofQuality } from '../../proofReview';
import type { ProofDecision } from '../../system';
import { ProofTypeIcon } from '../system-assets';

export { proofStatusMeta, type ProofStatusMeta };

type Props = {
  decision?: ProofDecision;
  quality?: ProofQuality;
};

export function ProofStatusPill({ decision, quality }: Props) {
  const meta = proofStatusMeta({ decision, quality });
  const toneStyle = toneStyles[meta.tone];

  return (
    <View style={[styles.pill, toneStyle.pill]}>
      <ProofTypeIcon type={meta.iconType} status={meta.iconStatus} size={24} />
      <Text style={[styles.label, toneStyle.text]}>{meta.label}</Text>
    </View>
  );
}

const toneStyles: Record<ProofStatusTone, { pill: object; text: object }> = {
  success: {
    pill: {
      borderColor: 'rgba(91, 255, 160, 0.58)',
      backgroundColor: 'rgba(20, 83, 45, 0.18)',
    },
    text: {
      color: '#5BFFA0',
    },
  },
  warning: {
    pill: {
      borderColor: 'rgba(251, 191, 36, 0.52)',
      backgroundColor: 'rgba(251, 191, 36, 0.08)',
    },
    text: {
      color: '#FBBF24',
    },
  },
  danger: {
    pill: {
      borderColor: 'rgba(255, 92, 114, 0.54)',
      backgroundColor: 'rgba(127, 29, 29, 0.18)',
    },
    text: {
      color: '#FF5C72',
    },
  },
  muted: {
    pill: {
      borderColor: 'rgba(125, 211, 252, 0.24)',
      backgroundColor: 'rgba(7, 24, 48, 0.5)',
    },
    text: {
      color: '#DBF3FF',
    },
  },
};

const styles = StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  label: {
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 12,
    letterSpacing: 1.8,
  },
});
