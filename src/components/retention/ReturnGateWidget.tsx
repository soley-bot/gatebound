import { Pressable, Text, View } from 'react-native';

import { styles } from '../../appStyles';
import { BracketLabel, StripeDivider } from '../app-shell/HudPrimitives';
import { Panel } from '../app-shell/ShellPrimitives';
import { useSystemTheme } from '../app-shell/SystemThemeProvider';
import { SystemIcon } from '../system';
import { buildReturnGateReadout } from '../../returnGate';
import type { GameState, Quest } from '../../systemTypes';

export function ReturnGateWidget({
  game,
  onOpenQuest,
  onOpenQuestBoard,
}: {
  game: GameState;
  onOpenQuest: (quest: Quest) => void;
  onOpenQuestBoard: () => void;
}) {
  const theme = useSystemTheme();
  const gate = buildReturnGateReadout(game);
  const quest = gate.quest;
  const tone = gate.status === 'clear' ? 'complete' : gate.status === 'blocked' || gate.status === 'overdue' ? 'failed' : 'pending';
  const action = quest ? () => onOpenQuest(quest) : onOpenQuestBoard;

  return (
    <Panel tone={tone} compact animate={false}>
      <View style={styles.returnGateHeader}>
        <View style={styles.returnGateTitleBlock}>
          <BracketLabel>{theme.surfaceNoun.toUpperCase()} / {gate.title.toUpperCase()}</BracketLabel>
          <Text style={styles.returnGatePrimary} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.72}>
            {gate.primaryLine}
          </Text>
        </View>
        <View style={[
          styles.returnGateTimer,
          {
            borderColor: gate.status === 'clear' ? '#5BFFA0' : gate.status === 'blocked' || gate.status === 'overdue' ? '#FF5C72' : theme.accentGlow,
            backgroundColor: gate.status === 'clear' ? 'rgba(91, 255, 160, 0.1)' : gate.status === 'blocked' || gate.status === 'overdue' ? 'rgba(255, 92, 114, 0.12)' : theme.accentSoft,
          },
        ]}>
          <Text style={[
            styles.returnGateTimerValue,
            { color: gate.status === 'clear' ? '#5BFFA0' : gate.status === 'blocked' || gate.status === 'overdue' ? '#FF5C72' : theme.text },
          ]}>
            {gate.timerLabel}
          </Text>
          <Text style={styles.returnGateTimerHint}>{gate.timerHint}</Text>
        </View>
      </View>

      <StripeDivider />

      <Text style={styles.returnGateReason} numberOfLines={3}>{gate.reason}</Text>
      <View style={styles.returnGateProgressRow}>
        <Text style={styles.questProgressLabel}>DAILY CLEAR</Text>
        <View style={styles.questProgressTrack}>
          <View style={[styles.questProgressFill, { width: `${gate.progressPercent}%`, backgroundColor: theme.accent }]} />
        </View>
        <Text style={[styles.questProgressCount, { color: theme.text }]}>{gate.progressLabel}</Text>
      </View>

      <View style={styles.returnGateChipRow}>
        {gate.chips.map((chip) => (
          <View key={chip.label} style={styles.returnGateChip}>
            <Text style={styles.returnGateChipLabel}>{chip.label}</Text>
            <Text style={styles.returnGateChipValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
              {chip.value}
            </Text>
          </View>
        ))}
      </View>

      <View style={styles.returnGateHookRow}>
        <View style={styles.returnGateHookItem}>
          <SystemIcon name="calendar-check" size={15} color={theme.accent} />
          <Text style={styles.returnGateHookText} numberOfLines={1}>{gate.streakLine}</Text>
        </View>
        <View style={styles.returnGateHookItem}>
          <SystemIcon name="file-check-outline" size={15} color={theme.secondary} />
          <Text style={styles.returnGateHookText} numberOfLines={1}>{gate.proofLine}</Text>
        </View>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={gate.ctaLabel.toUpperCase()}
        onPress={action}
        style={({ pressed }) => [
          styles.returnGateButton,
          {
            borderColor: theme.accentGlow,
            backgroundColor: gate.status === 'blocked' || gate.status === 'overdue' ? 'rgba(255, 92, 114, 0.16)' : theme.accent,
          },
          pressed && styles.buttonPressed,
        ]}
      >
        <SystemIcon
          name={quest ? 'target' : 'format-list-checks'}
          size={16}
          color={gate.status === 'blocked' || gate.status === 'overdue' ? '#FFD6DC' : theme.accentText}
        />
        <Text
          style={[
            styles.returnGateButtonText,
            { color: gate.status === 'blocked' || gate.status === 'overdue' ? '#FFD6DC' : theme.accentText },
          ]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.72}
        >
          {gate.ctaLabel}
        </Text>
      </Pressable>
    </Panel>
  );
}
