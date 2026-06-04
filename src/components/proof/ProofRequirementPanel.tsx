import { StyleSheet, Text, View } from 'react-native';

import { useSystemTheme } from '../app-shell/SystemThemeProvider';
import { ProofChecklist, type ProofChecklistDisplayItem } from './ProofChecklist';

type Props = {
  strictnessLabel: string;
  requirements: string[];
  checklistItems: ProofChecklistDisplayItem[];
  canSubmit: boolean;
  canEdit: boolean;
  missingRequired: string[];
};

export function ProofRequirementPanel({
  strictnessLabel,
  requirements,
  checklistItems,
  canSubmit,
  canEdit,
  missingRequired,
}: Props) {
  const theme = useSystemTheme();
  return (
    <>
      <View
        style={[
          styles.requirementsBox,
          {
            borderColor: theme.accentSoft,
            backgroundColor: theme.accentDim,
            borderRadius: theme.panelRadius,
          },
        ]}
      >
        <Text style={[styles.requirementsTitle, { color: theme.text }]}>PROOF NEEDED / {strictnessLabel.toUpperCase()}</Text>
        {requirements.map((requirement, index) => (
          <Text key={`${requirement}-${index}`} style={[styles.requirements, { color: theme.textMuted }]}>
            {requirement}
          </Text>
        ))}
      </View>

      <ProofChecklist items={checklistItems} />
      {!canSubmit && canEdit ? (
        <Text style={styles.missingProofText}>{missingRequired[0]}</Text>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  requirements: {
    color: 'rgba(219, 243, 255, 0.62)',
    fontFamily: 'JetBrainsMono_400Regular',
    fontSize: 11,
    lineHeight: 16,
  },
  requirementsBox: {
    borderWidth: 1,
    borderColor: 'rgba(125, 211, 252, 0.24)',
    backgroundColor: 'rgba(14, 165, 233, 0.08)',
    padding: 10,
    gap: 4,
  },
  requirementsTitle: {
    color: '#BAE6FD',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0,
  },
  missingProofText: {
    color: '#FBBF24',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 10,
    letterSpacing: 0,
    lineHeight: 15,
  },
});
