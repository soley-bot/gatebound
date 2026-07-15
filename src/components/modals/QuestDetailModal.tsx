import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useState } from 'react';

import { styles } from '../../appStyles';
import ProofForm, { type ProofFormResult } from '../ProofForm';
import { BracketLabel, StripeDivider } from '../app-shell/HudPrimitives';
import { Overlay, SystemButton } from '../app-shell/ShellPrimitives';
import { useSystemTheme } from '../app-shell/SystemThemeProvider';
import type { ProofDecision, Quest } from '../../system';
import type { ProofCompletionOutcome } from '../../proofReview';
import { getAwakeningQuestModalPresentation } from '../../awakeningProgression';
import { BossGateMoment } from '../moments';
import { ProofStateCallout } from '../proof';

export function QuestDetailModal({
  quest,
  proofPayload,
  onClose,
  onProofReviewed,
  onVerify,
}: {
  quest: Quest;
  proofPayload?: unknown;
  onClose: () => void;
  onProofReviewed: (decision: ProofDecision, review?: ProofFormResult) => void;
  onVerify: (review?: ProofFormResult) => ProofCompletionOutcome;
}) {
  const theme = useSystemTheme();
  const presentation = getAwakeningQuestModalPresentation(quest.id);
  const { isAwakening } = presentation;
  const [showProof, setShowProof] = useState(presentation.openProofInitially);
  const proofNeedsWork = isProofNeedsWork(quest);

  return (
    <Overlay onClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 14 : 0}
        style={styles.modalKeyboardAvoid}
      >
        <View style={[styles.modalCard, showProof ? styles.proofModalCard : styles.questModalCard]}>
          <View style={styles.modalShell}>
            <View style={[styles.modalTopRow, showProof && !presentation.showProofHeader ? styles.modalTopRowCloseOnly : null]}>
              {showProof && !presentation.showProofHeader ? null : (
                <BracketLabel>{showProof ? `${theme.surfaceNoun.toUpperCase()} / PROOF` : `${theme.surfaceNoun.toUpperCase()} / QUEST`}</BracketLabel>
              )}
              <Pressable onPress={onClose} style={styles.closeButton}>
                <Text style={styles.closeButtonText}>X</Text>
              </Pressable>
            </View>

            {showProof ? (
              <ScrollView
                style={styles.modalScroll}
                contentContainerStyle={styles.modalScrollContent}
                showsVerticalScrollIndicator={false}
                nestedScrollEnabled
                keyboardDismissMode="interactive"
                keyboardShouldPersistTaps="handled"
              >
                <ProofForm
                  questId={quest.id}
                  questTitle={quest.title}
                  verificationRequirements={quest.verify}
                  quest={{
                    id: quest.id,
                    title: quest.title,
                    description: quest.description,
                    stat_key: quest.statKey,
                    difficulty: quest.difficulty,
                    stake: quest.stake,
                    verification_requirements: [quest.verify],
                    proof_policy: quest.proofPolicy,
                    proof_decision: quest.proofDecision,
                    proof_quality: quest.proofQuality,
                  }}
                  payload={proofPayload}
                  initialNote={proofNeedsWork ? quest.proofNote : undefined}
                  initialTimerSeconds={proofNeedsWork ? quest.timerSeconds : undefined}
                  onSubmitted={(result) => {
                    if (result.decision === 'accepted') {
                      return onVerify(result);
                    }
                    setShowProof(false);
                    onProofReviewed(result.decision, result);
                  }}
                  onAcceptedContinue={onClose}
                  onCancel={() => isAwakening ? onClose() : setShowProof(false)}
                />
              </ScrollView>
            ) : (
              <ScrollView
                style={styles.modalScroll}
                contentContainerStyle={[styles.modalStaticContent, styles.modalScrollContent]}
                showsVerticalScrollIndicator={false}
                nestedScrollEnabled
              >
                <StripeDivider />
                {quest.difficulty === 'boss' ? (
                  <BossGateMoment quest={quest} />
                ) : (
                  <Text style={styles.questGateStamp}>QUEST FOUND</Text>
                )}
                <Text style={styles.modalTitle}>{quest.title}</Text>
                <Text style={styles.modalDesc}>{quest.description}</Text>

                {proofNeedsWork ? (
                  <ProofStateCallout
                    decision={quest.proofDecision}
                    quality={quest.proofQuality}
                    suggestedNextProof={quest.suggestedNextProof}
                    lastNote={quest.proofNote}
                  />
                ) : null}

                {quest.breakdown && quest.breakdown.length > 0 ? (
                  <View style={styles.verifyBlock}>
                    <Text style={styles.verifyHeading}>STEPS</Text>
                    {quest.breakdown.map((step, index) => (
                      <Text key={index} style={styles.verifyLine}>{'> '} {step}</Text>
                    ))}
                  </View>
                ) : null}

                <View style={styles.rewardGrid}>
                  <RewardCell label="EXP" value={`+${quest.xpReward}`} color="#FFD24D" />
                  <RewardCell label="STAT" value={quest.statKey} color={theme.text} />
                  <RewardCell label="RISK" value={String(quest.stake)} color="#FF5C72" />
                  <RewardCell label="DIFFICULTY" value={quest.difficulty.toUpperCase()} color="#C4B5FD" />
                </View>
              </ScrollView>
            )}
            {!showProof ? (
              <View style={styles.modalFooter}>
                <SystemButton label={proofNeedsWork ? 'Retry proof' : 'Submit proof'} onPress={() => setShowProof(true)} />
              </View>
            ) : null}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Overlay>
  );
}

function isProofNeedsWork(quest: Quest) {
  return quest.proofDecision === 'needs_more_evidence' || quest.proofDecision === 'rejected';
}

function RewardCell({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <View style={styles.rewardCell}>
      <Text style={styles.rewardLabel}>{label}</Text>
      <Text style={[styles.rewardValue, { color }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.68}>{value}</Text>
    </View>
  );
}
