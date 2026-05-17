import { Pressable, ScrollView, Text, View } from 'react-native';

import { styles } from '../appStyles';
import { BracketLabel, StripeDivider } from '../components/app-shell/HudPrimitives';
import { Panel, SystemButton } from '../components/app-shell/ShellPrimitives';
import { useCountdown } from '../hooks/useCountdown';
import { calculateCycleDeadline, type GameState, type Quest } from '../system';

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
  const pendingCount = game.quests.filter((quest) => quest.status === 'pending').length;
  const failedCount = game.quests.filter((quest) => quest.status === 'failed').length;
  const totalCount = Math.max(game.quests.length, 1);
  const allComplete = pendingCount === 0 && game.quests.length > 0 && failedCount === 0;
  const allClosedWithFailures = pendingCount === 0 && failedCount > 0;
  const earliestDue = game.quests
    .filter((quest) => quest.status === 'pending')
    .reduce<number | null>((min, quest) => (min === null ? quest.dueAt : Math.min(min, quest.dueAt)), null);
  const deadline = earliestDue ?? calculateCycleDeadline(Date.now(), game.profile?.dailyMinutes);
  const countdown = useCountdown(deadline, !allComplete && !allClosedWithFailures);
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

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.screenContent}>
      <Panel>
        <View style={styles.questHeader}>
          <View style={styles.questHeaderTitleBlock}>
            <BracketLabel>DAILY / QUEST / LOG</BracketLabel>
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
            <View style={[styles.questProgressFill, { width: `${((game.quests.length - pendingCount) / totalCount) * 100}%` }]} />
          </View>
          <Text style={styles.questProgressCount}>{game.quests.length - pendingCount}/{game.quests.length}</Text>
        </View>
      </Panel>

      <Panel>
        <View style={styles.objectivesPanelInner}>
          <BracketLabel>ACTIVE / QUESTS</BracketLabel>
          {game.quests.length === 0 ? (
            <Text style={styles.bodyText}>No quests yet. Create a new daily set to continue.</Text>
          ) : (
            <View style={styles.questList}>
              {game.quests.map((quest) => (
                <QuestRow
                  key={quest.id}
                  quest={quest}
                  onOpen={() => onOpenQuest(quest)}
                />
              ))}
            </View>
          )}
        </View>
      </Panel>

      {allComplete || allClosedWithFailures || game.quests.length === 0 || countdown.expired ? (
        <Panel>
          <BracketLabel>DAILY / CONTROL</BracketLabel>
          <Text style={styles.bodyText}>
            {allComplete
              ? 'All quests are done. Create a new daily set to keep going.'
              : allClosedWithFailures
              ? 'Failed quests are recorded. Create new quests when you are ready to continue.'
              : countdown.expired
              ? 'Daily time is over. Create a fresh set and continue.'
              : 'No active quests found.'}
          </Text>
          <SystemButton
            label={isGenerating ? 'Creating AI quests...' : 'Create new quests'}
            onPress={onRegenerateQuests}
            disabled={isGenerating}
          />
        </Panel>
      ) : null}
    </ScrollView>
  );
}

function QuestRow({
  quest,
  onOpen,
}: {
  quest: Quest;
  onOpen: () => void;
}) {
  const locked = quest.status !== 'pending';
  const progress = quest.status === 'complete' ? 1 : quest.status === 'failed' ? 0 : 0;
  const goal = 1;

  return (
    <Pressable
      onPress={onOpen}
      disabled={locked}
      style={[styles.questRow, quest.status === 'complete' && styles.questRowDone]}
    >
      <View style={styles.questTopRow}>
        <Pressable
          onPress={(event) => {
            event.stopPropagation();
            if (quest.status === 'pending') {
              onOpen();
            }
          }}
          disabled={locked}
          style={[styles.questCheckBox, quest.status === 'complete' && styles.questCheckBoxDone]}
        >
          <Text style={styles.questCheckText}>{quest.status === 'complete' ? 'OK' : ''}</Text>
        </Pressable>
        <View style={styles.questTitleBlock}>
          <Text style={styles.questTitle} numberOfLines={2}>{quest.title}</Text>
          <View style={styles.questMetaRow}>
            <Text style={styles.questTarget} numberOfLines={2}>{quest.statKey} / {quest.reasoning.split('.')[0].toUpperCase()}</Text>
            <Text style={styles.questProgressText}>[{progress}/{goal}]</Text>
          </View>
        </View>
        <View style={styles.rewardBlock}>
          <Text style={styles.rewardMiniLabel}>REWARD</Text>
          <Text style={styles.rewardMiniValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>+{quest.xpReward} EXP</Text>
        </View>
      </View>
    </Pressable>
  );
}
