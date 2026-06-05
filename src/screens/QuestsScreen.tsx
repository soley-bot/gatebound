import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { styles } from '../appStyles';
import { BracketLabel, StripeDivider } from '../components/app-shell/HudPrimitives';
import { SegmentedControl, type SegmentOption } from '../components/app-shell/SegmentedControl';
import { Panel, SystemButton } from '../components/app-shell/ShellPrimitives';
import { ProofStateCallout } from '../components/proof';
import { useSystemTheme } from '../components/app-shell/SystemThemeProvider';
import { useCountdown } from '../hooks/useCountdown';
import { recommendFocusMission } from '../focusMissions';
import { getReadinessLine } from '../readinessLine';
import { calculateCycleDeadline, type GameState, type Quest } from '../system';

type QuestFilter = 'active' | 'all' | 'closed' | 'boss';

export function QuestsScreen({
  game,
  isGenerating,
  onOpenQuest,
  onRegenerateQuests,
}: {
  game: GameState;
  isGenerating: boolean;
  onOpenQuest: (quest: Quest) => void;
  onRegenerateQuests: () => void;
}) {
  const [expandedClosedQuestId, setExpandedClosedQuestId] = useState<string | null>(null);
  const [questFilter, setQuestFilter] = useState<QuestFilter>('active');
  const theme = useSystemTheme();
  const now = Date.now();
  const pendingCount = game.quests.filter((quest) => quest.status === 'pending').length;
  const completedCount = game.quests.filter((quest) => quest.status === 'complete').length;
  const failedCount = game.quests.filter((quest) => quest.status === 'failed').length;
  const closedCount = completedCount + failedCount;
  const bossCount = game.quests.filter((quest) => quest.difficulty === 'boss').length;
  const overduePendingCount = game.quests.filter((quest) => quest.status === 'pending' && quest.dueAt <= now).length;
  const totalCount = Math.max(game.quests.length, 1);
  const questFilterOptions: SegmentOption<QuestFilter>[] = [
    { key: 'active', label: 'Active', meta: String(pendingCount) },
    { key: 'all', label: 'All', meta: String(game.quests.length) },
    { key: 'closed', label: 'Closed', meta: String(closedCount) },
    { key: 'boss', label: 'Boss', meta: String(bossCount) },
  ];
  const visibleQuests = game.quests.filter((quest) => filterQuest(quest, questFilter));
  const allComplete = pendingCount === 0 && game.quests.length > 0 && failedCount === 0;
  const allClosedWithFailures = pendingCount === 0 && failedCount > 0;
  const earliestDue = game.quests
    .filter((quest) => quest.status === 'pending')
    .reduce<number | null>((min, quest) => (min === null ? quest.dueAt : Math.min(min, quest.dueAt)), null);
  const deadline = earliestDue ?? calculateCycleDeadline(Date.now(), game.profile?.dailyMinutes);
  const countdown = useCountdown(deadline, !allComplete && !allClosedWithFailures);
  const focusMission = recommendFocusMission(game, now);
  const readiness = getReadinessLine(game, now);
  const timerTitle = allComplete
    ? 'DAILY CLEAR'
    : allClosedWithFailures
    ? 'DAILY CLOSED'
    : countdown.expired
    ? 'DAILY RESET PASSED'
    : 'DAILY RESET IN';
  const timerValue = allComplete || allClosedWithFailures ? 'DONE' : countdown.formatted;
  const timerHint = allComplete
    ? 'QUESTS CLEAR'
    : allClosedWithFailures
    ? 'FAILED QUESTS RECORDED'
    : countdown.expired
    ? 'PENALTY PENDING'
    : 'TIME LEFT';
  const hasExpiredPendingQuests = countdown.expired && overduePendingCount > 0;
  const controlCopy = allComplete
    ? 'All quests are done. Create a new daily set to keep going.'
    : allClosedWithFailures
    ? 'Failed quests are recorded. Create new quests when you are ready to continue.'
    : hasExpiredPendingQuests
    ? `Daily time is over. Run daily reset from Log first so ${overduePendingCount} overdue ${overduePendingCount === 1 ? 'quest is' : 'quests are'} recorded before new quests are created.`
    : countdown.expired
    ? 'Daily time is over, but no overdue pending quests are waiting for penalty. Create a fresh set and continue.'
    : 'No active quests found.';
  const controlLabel = isGenerating
    ? 'Creating System quests...'
    : hasExpiredPendingQuests
    ? 'Reset overdue quests first'
    : 'Create new quests';

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.screenContent}>
      <Panel>
        <View style={styles.questHeader}>
          <View style={styles.questHeaderTitleBlock}>
            <BracketLabel>{theme.questLabel}</BracketLabel>
            <Text style={styles.questCycleTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>{timerTitle}</Text>
          </View>
          <View style={styles.timerBlock}>
            <Text style={styles.timerText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>{timerValue}</Text>
            <Text style={styles.timerWarn}>{timerHint}</Text>
          </View>
        </View>
        <StripeDivider />
        <View style={styles.questProgressRow}>
          <Text style={styles.questProgressLabel}>COMPLETED</Text>
          <View style={styles.questProgressTrack}>
            <View style={[styles.questProgressFill, { width: `${(completedCount / totalCount) * 100}%`, backgroundColor: theme.accent }]} />
          </View>
          <Text style={[styles.questProgressCount, { color: theme.text }]}>{completedCount}/{game.quests.length}</Text>
          {failedCount > 0 ? <Text style={styles.questProgressFailed}>FAILED {failedCount}</Text> : null}
        </View>
      </Panel>

      <Panel>
        <View style={styles.questHeader}>
          <View style={styles.questHeaderTitleBlock}>
            <BracketLabel>{theme.surfaceNoun.toUpperCase()} / FOCUS MISSION</BracketLabel>
            <Text style={styles.questCycleTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
              {focusMission.status.toUpperCase()}
            </Text>
          </View>
          <View style={styles.timerBlock}>
            <Text style={styles.timerText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
              {readiness.status.toUpperCase()}
            </Text>
            <Text style={styles.timerWarn}>READINESS</Text>
          </View>
        </View>
        <StripeDivider />
        <Text style={styles.bodyText} numberOfLines={2}>
          {focusMission.readout}
        </Text>
        <View style={styles.questProgressRow}>
          <Text style={styles.questProgressLabel}>LOCK</Text>
          <View style={styles.questProgressTrack}>
            <View style={[styles.questProgressFill, { width: `${Math.min(100, focusMission.lockInMinutes * 2)}%`, backgroundColor: theme.secondary }]} />
          </View>
          <Text style={[styles.questProgressCount, { color: theme.text }]}>{focusMission.lockInMinutes}m</Text>
          <Text style={styles.questProgressFailed}>STA {focusMission.staminaCost}</Text>
        </View>
        <Text style={styles.statusGoalLine} numberOfLines={1}>
          LINE / {readiness.readout}
        </Text>
      </Panel>

      <Panel>
        <View style={styles.objectivesPanelInner}>
          <BracketLabel>{theme.surfaceNoun.toUpperCase()} / FILTER</BracketLabel>
          <View style={styles.questList}>
            <SegmentedControl
              options={questFilterOptions}
              value={questFilter}
              onChange={setQuestFilter}
            />
          </View>
          <StripeDivider />
          <BracketLabel>{getQuestFilterTitle(questFilter)}</BracketLabel>
          {game.quests.length === 0 ? (
            <Text style={styles.bodyText}>No quests yet. Create a new daily set to continue.</Text>
          ) : visibleQuests.length === 0 ? (
            <Text style={styles.bodyText}>{getQuestFilterEmptyCopy(questFilter)}</Text>
          ) : (
            <View style={styles.questList}>
              {visibleQuests.map((quest) => (
                <QuestRow
                  key={quest.id}
                  quest={quest}
                  frame={theme.frame}
                  accent={theme.accent}
                  accentSoft={theme.accentSoft}
                  accentGlow={theme.accentGlow}
                  text={theme.text}
                  textMuted={theme.textMuted}
                  isExpanded={expandedClosedQuestId === quest.id}
                  onOpen={() => {
                    if (quest.status === 'pending') {
                      onOpenQuest(quest);
                      return;
                    }
                    setExpandedClosedQuestId((current) => (current === quest.id ? null : quest.id));
                  }}
                />
              ))}
            </View>
          )}
        </View>
      </Panel>

      {allComplete || allClosedWithFailures || game.quests.length === 0 || countdown.expired ? (
        <Panel>
          <BracketLabel>{theme.controlLabel}</BracketLabel>
          <Text style={styles.bodyText}>{controlCopy}</Text>
          <SystemButton
            label={controlLabel}
            onPress={onRegenerateQuests}
            disabled={isGenerating || hasExpiredPendingQuests}
          />
        </Panel>
      ) : null}
    </ScrollView>
  );
}

function filterQuest(quest: Quest, filter: QuestFilter) {
  if (filter === 'active') return quest.status === 'pending';
  if (filter === 'closed') return quest.status !== 'pending';
  if (filter === 'boss') return quest.difficulty === 'boss';
  return true;
}

function getQuestFilterTitle(filter: QuestFilter) {
  if (filter === 'active') return 'ACTIVE / QUESTS';
  if (filter === 'closed') return 'CLOSED / QUESTS';
  if (filter === 'boss') return 'BOSS / QUESTS';
  return 'ALL / QUESTS';
}

function getQuestFilterEmptyCopy(filter: QuestFilter) {
  if (filter === 'active') return 'No active quests in this cycle. Check Closed for resolved quests or create a new daily set when available.';
  if (filter === 'closed') return 'No closed quests yet. Active quests will move here after completion or failure.';
  if (filter === 'boss') return 'No boss gate is present in this cycle.';
  return 'No quests match this view.';
}

function QuestRow({
  quest,
  frame,
  accent,
  accentSoft,
  accentGlow,
  text,
  textMuted,
  isExpanded,
  onOpen,
}: {
  quest: Quest;
  frame: 'decree' | 'grid' | 'guide' | 'clash';
  accent: string;
  accentSoft: string;
  accentGlow: string;
  text: string;
  textMuted: string;
  isExpanded: boolean;
  onOpen: () => void;
}) {
  const progress = quest.status === 'complete' ? 1 : quest.status === 'failed' ? 0 : 0;
  const goal = 1;
  const isComplete = quest.status === 'complete';
  const isFailed = quest.status === 'failed';
  const proofNeedsWork = quest.status === 'pending' && isProofNeedsWork(quest);
  const statusLabel = isComplete
    ? 'CLEAR'
    : isFailed
    ? 'FAILED'
    : proofNeedsWork
    ? 'NEEDS WORK'
    : 'OPEN';

  return (
    <Pressable
      onPress={onOpen}
      style={({ pressed }) => [
        styles.questRow,
        {
          borderBottomColor: accentSoft,
          borderLeftWidth: frame === 'clash' ? 3 : 0,
          borderLeftColor: accent,
          borderRadius: frame === 'guide' ? 8 : 0,
          backgroundColor: frame === 'decree' ? accentSoft : undefined,
        },
        isComplete && styles.questRowDone,
        isFailed && styles.questRowFailed,
        proofNeedsWork && styles.questRowProofIssue,
        pressed && styles.buttonPressed,
      ]}
    >
      <View style={styles.questTopRow}>
        <View style={[
          styles.questCheckBox,
          { borderColor: accentGlow, backgroundColor: accentSoft },
          isComplete && styles.questCheckBoxDone,
          isFailed && styles.questCheckBoxFailed,
          proofNeedsWork && styles.questCheckBoxProofIssue,
        ]}>
          <Text style={styles.questCheckText}>{isComplete ? 'OK' : isFailed || proofNeedsWork ? '!' : ''}</Text>
        </View>
        <View style={styles.questTitleBlock}>
          <Text style={[styles.questTitle, { color: text }]} numberOfLines={2}>{quest.title}</Text>
          <View style={styles.questMetaRow}>
            <Text style={[styles.questTarget, { color: textMuted }]} numberOfLines={2}>{quest.statKey} / {quest.reasoning.split('.')[0].toUpperCase()}</Text>
            <Text style={[styles.questProgressText, { color: text }]}>[{progress}/{goal}]</Text>
            <View style={[
              styles.questStatusPill,
              { borderColor: accentGlow, backgroundColor: accentSoft },
              isComplete && styles.questStatusPillComplete,
              isFailed && styles.questStatusPillFailed,
              proofNeedsWork && styles.questStatusPillProofIssue,
            ]}>
              <Text style={[styles.questStatusPillText, { color: text }]}>{statusLabel}</Text>
            </View>
          </View>
        </View>
        <View style={styles.rewardBlock}>
          <Text style={styles.rewardMiniLabel}>REWARD</Text>
          <Text style={[styles.rewardMiniValue, { color: accent }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>+{quest.xpReward} EXP</Text>
        </View>
      </View>
      {proofNeedsWork ? (
        <ProofStateCallout
          decision={quest.proofDecision}
          quality={quest.proofQuality}
          suggestedNextProof={quest.suggestedNextProof}
          compact
        />
      ) : null}
      {isExpanded && quest.status !== 'pending' ? (
        <View style={styles.questReadOnlyPanel}>
          <Text style={styles.questReadOnlyLabel}>READ ONLY INSPECTION</Text>
          <Text style={styles.questReadOnlyText}>{quest.description}</Text>
          <Text style={styles.questReadOnlyLine}>
            RESULT / {isComplete ? 'Quest reward already resolved.' : 'Quest failed and is archived for review.'}
          </Text>
          <Text style={styles.questReadOnlyLine}>PROOF / {quest.verify}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

function isProofNeedsWork(quest: Quest) {
  return quest.proofDecision === 'needs_more_evidence' || quest.proofDecision === 'rejected';
}
