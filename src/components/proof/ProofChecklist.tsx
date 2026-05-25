import { StyleSheet, Text, View } from 'react-native';

import { ProofTypeIcon, type ProofTypeIconStatus, type ProofTypeIconType } from '../system-assets';

export type ProofChecklistDisplayItem = {
  id: string;
  label: string;
  detail: string;
  level: 'required' | 'recommended' | 'optional';
  satisfied: boolean;
};

type Props = {
  items: ProofChecklistDisplayItem[];
};

export function ProofChecklist({ items }: Props) {
  return (
    <View style={styles.checklistBox}>
      {items.map((item) => (
        <ProofChecklistRow key={item.id} item={item} />
      ))}
    </View>
  );
}

function ProofChecklistRow({ item }: { item: ProofChecklistDisplayItem }) {
  const status = item.satisfied ? 'OK' : item.level === 'required' ? 'REQ' : item.level === 'recommended' ? 'REC' : 'OPT';
  const iconStatus: ProofTypeIconStatus = item.satisfied ? 'satisfied' : item.level;
  const iconType = getProofIconType(item);

  return (
    <View style={[styles.checklistRow, item.satisfied && styles.checklistRowDone]}>
      <View style={[styles.checklistBadge, item.satisfied && styles.checklistBadgeDone]}>
        <ProofTypeIcon type={iconType} status={iconStatus} size={28} />
        <Text style={[styles.checklistBadgeText, item.satisfied && styles.checklistBadgeTextDone]}>{status}</Text>
      </View>
      <View style={styles.checklistCopy}>
        <Text style={styles.checklistLabel}>{item.label}</Text>
        <Text style={styles.checklistDetail}>{item.detail}</Text>
      </View>
    </View>
  );
}

function getProofIconType(item: ProofChecklistDisplayItem): ProofTypeIconType {
  const text = `${item.label} ${item.detail}`.toLowerCase();

  if (item.id === 'supporting_signal') return 'screenshot';
  if (text.includes('photo') || text.includes('image')) return 'photo';
  if (text.includes('screen') || text.includes('upload')) return 'screenshot';
  if (text.includes('timer') || text.includes('minute') || text.includes('time')) return 'timer';
  return 'note';
}

const styles = StyleSheet.create({
  checklistBox: {
    gap: 6,
  },
  checklistRow: {
    flexDirection: 'row',
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(125, 211, 252, 0.18)',
    backgroundColor: 'rgba(7, 24, 48, 0.5)',
    padding: 8,
    alignItems: 'flex-start',
  },
  checklistRowDone: {
    borderColor: 'rgba(91, 255, 160, 0.32)',
    backgroundColor: 'rgba(20, 83, 45, 0.18)',
  },
  checklistBadge: {
    minWidth: 42,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  checklistBadgeDone: {
    opacity: 1,
  },
  checklistBadgeText: {
    color: '#FDE68A',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 9,
    letterSpacing: 0.8,
  },
  checklistBadgeTextDone: {
    color: '#5BFFA0',
  },
  checklistCopy: {
    flex: 1,
    gap: 2,
  },
  checklistLabel: {
    color: '#DBF3FF',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 11,
    letterSpacing: 1,
  },
  checklistDetail: {
    color: 'rgba(219, 243, 255, 0.62)',
    fontFamily: 'JetBrainsMono_400Regular',
    fontSize: 10,
    lineHeight: 15,
  },
});
