import { StyleSheet, Text, View } from 'react-native';

import type { Quest } from '../../system';
import { MomentBackdrop, SystemSigil } from '../system-assets';

type Props = {
  quest: Pick<Quest, 'stake' | 'xpReward' | 'verify'>;
};

export function BossGateMoment({ quest }: Props) {
  return (
    <MomentBackdrop tone="boss" style={styles.backdrop}>
      <View style={styles.row}>
        <SystemSigil variant="body" size={52} active label="BOSS" />
        <View style={styles.copy}>
          <Text style={styles.eyebrow}>BOSS GATE</Text>
          <Text style={styles.title}>High-stakes proof check</Text>
          <Text style={styles.detail} numberOfLines={3}>
            Clear this gate to record a boss signal. Rewards stay deterministic; the System flavor is cosmetic.
          </Text>
        </View>
      </View>
      <View style={styles.metrics}>
        <BossMetric label="RISK" value={String(quest.stake)} />
        <BossMetric label="EXP" value={`+${quest.xpReward}`} />
      </View>
      <BossMetric label="PROOF" value={quest.verify} wide />
    </MomentBackdrop>
  );
}

function BossMetric({ label, value, wide = false }: { label: string; value: string; wide?: boolean }) {
  return (
    <View style={[styles.metric, wide && styles.metricWide]}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text
        style={[styles.metricValue, wide && styles.metricValueWide]}
        numberOfLines={wide ? 2 : 1}
        adjustsFontSizeToFit={!wide}
        minimumFontScale={0.58}
      >
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    marginBottom: 12,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 14,
  },
  copy: {
    flex: 1,
    gap: 3,
  },
  eyebrow: {
    color: '#FF7A93',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 10,
    letterSpacing: 0.8,
  },
  title: {
    color: '#FFE4E8',
    fontFamily: 'ChakraPetch_700Bold',
    fontSize: 18,
    letterSpacing: 0,
  },
  detail: {
    color: 'rgba(255, 228, 232, 0.72)',
    fontFamily: 'JetBrainsMono_400Regular',
    fontSize: 10,
    lineHeight: 15,
  },
  metrics: {
    flexDirection: 'row',
    gap: 7,
    marginTop: 12,
  },
  metric: {
    backgroundColor: 'rgba(2, 6, 23, 0.48)',
    borderColor: 'rgba(255, 122, 147, 0.28)',
    borderWidth: 1,
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 8,
    paddingVertical: 7,
  },
  metricWide: {
    marginTop: 7,
    width: '100%',
  },
  metricLabel: {
    color: 'rgba(255, 214, 220, 0.62)',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 8,
    letterSpacing: 0.7,
  },
  metricValue: {
    color: '#FFD6DC',
    fontFamily: 'ChakraPetch_700Bold',
    fontSize: 13,
    letterSpacing: 0,
    marginTop: 2,
  },
  metricValueWide: {
    fontSize: 11,
    lineHeight: 15,
  },
});
