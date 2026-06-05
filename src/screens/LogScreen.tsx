import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { styles } from '../appStyles';
import { BracketLabel, formatTime } from '../components/app-shell/HudPrimitives';
import { DangerButton, Panel, SystemButton } from '../components/app-shell/ShellPrimitives';
import { useSystemTheme } from '../components/app-shell/SystemThemeProvider';
import { buildLogFeed } from '../logFeed';
import type { GameState } from '../system';

export function LogScreen({
  game,
  onTriggerPenalty,
}: {
  game: GameState;
  onTriggerPenalty: () => void;
}) {
  const theme = useSystemTheme();
  const [confirmReset, setConfirmReset] = useState(false);
  const [showFullLog, setShowFullLog] = useState(false);
  const now = Date.now();
  const overduePendingCount = game.quests.filter((quest) => quest.status === 'pending' && quest.dueAt <= now).length;
  const futurePendingCount = game.quests.filter((quest) => quest.status === 'pending' && quest.dueAt > now).length;
  const hasOverduePendingQuests = overduePendingCount > 0;
  const feed = buildLogFeed(game.logs, showFullLog);

  function handleConfirmReset() {
    if (!hasOverduePendingQuests) return;
    onTriggerPenalty();
    setConfirmReset(false);
  }

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.screenContent}>
      <Panel>
        <View style={styles.logPanelHeader}>
          <BracketLabel>{theme.surfaceNoun.toUpperCase()} / MESSAGE / LOG</BracketLabel>
          <Text style={[styles.logPanelMeta, { color: theme.textMuted }]}>
            {showFullLog ? 'FULL' : 'LATEST'} {feed.entries.length}/{feed.totalCount}
          </Text>
        </View>
        <View style={styles.logList}>
          {feed.entries.map((entry) => (
            <LogEntryRow key={entry.id} entry={entry} />
          ))}
        </View>
        {feed.hiddenCount > 0 || showFullLog ? (
          <Pressable
            onPress={() => setShowFullLog((current) => !current)}
            style={({ pressed }) => [
              localStyles.logToggleButton,
              {
                borderColor: theme.accentSoft,
                backgroundColor: theme.accentDim,
                borderRadius: theme.panelRadius,
              },
              pressed && styles.buttonPressed,
            ]}
          >
            <Text style={[localStyles.logToggleText, { color: theme.accent }]}>
              {showFullLog ? 'SHOW LATEST ONLY' : `SHOW ${feed.hiddenCount} OLDER`}
            </Text>
          </Pressable>
        ) : null}
      </Panel>

      <Panel>
        <View style={styles.simPanelInner}>
          <BracketLabel danger={hasOverduePendingQuests}>{theme.controlLabel} / RESET</BracketLabel>
          <Text style={styles.simDescription}>
            FOR LOCAL BETA TESTING ONLY.{'\n'}
            {hasOverduePendingQuests
              ? 'RUN DAILY RESET TO RECORD OVERDUE QUESTS BEFORE GENERATING A NEW SET.'
              : 'NO OVERDUE QUESTS ARE WAITING FOR PENALTY RIGHT NOW.'}{'\n'}
            OVERDUE QUESTS: {overduePendingCount}
            {futurePendingCount > 0 ? ` / STILL ACTIVE: ${futurePendingCount}` : ''}
          </Text>
          {confirmReset && hasOverduePendingQuests ? (
            <View style={[localStyles.simConfirmBox, { borderColor: theme.danger, borderRadius: theme.panelRadius }]}>
              <Text style={localStyles.simConfirmTitle}>CONFIRM DAILY RESET</Text>
              <Text style={localStyles.simConfirmText}>
                This will apply failure penalties to {overduePendingCount} overdue {overduePendingCount === 1 ? 'quest' : 'quests'}.
              </Text>
              <View style={localStyles.simConfirmActions}>
                <Pressable
                  onPress={() => setConfirmReset(false)}
                  style={[
                    localStyles.simCancelButton,
                    {
                      borderColor: theme.accentSoft,
                      backgroundColor: theme.surface,
                      borderRadius: theme.panelRadius,
                    },
                  ]}
                >
                  <Text style={[localStyles.simCancelButtonText, { color: theme.text }]}>Cancel</Text>
                </Pressable>
                <View style={localStyles.simConfirmDangerAction}>
                  <DangerButton label="Apply reset" onPress={handleConfirmReset} />
                </View>
              </View>
            </View>
          ) : (
            <View style={styles.simSingleButtonRow}>
              {hasOverduePendingQuests ? (
                <DangerButton label="Run daily reset" onPress={() => setConfirmReset(true)} />
              ) : (
                <SystemButton label="No reset needed" onPress={() => undefined} disabled />
              )}
            </View>
          )}
        </View>
      </Panel>
    </ScrollView>
  );
}

const localStyles = StyleSheet.create({
  simConfirmBox: {
    marginTop: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 58, 92, 0.42)',
    backgroundColor: 'rgba(127, 29, 29, 0.18)',
    padding: 12,
    gap: 8,
  },
  simConfirmTitle: {
    color: '#FF7A93',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.7,
  },
  simConfirmText: {
    color: 'rgba(255, 226, 232, 0.78)',
    fontFamily: 'JetBrainsMono_400Regular',
    fontSize: 10,
    fontWeight: '400',
    lineHeight: 16,
  },
  simConfirmActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  simCancelButton: {
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(186, 230, 253, 0.28)',
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    paddingHorizontal: 14,
  },
  simCancelButtonText: {
    color: '#BAE6FD',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.6,
    textTransform: 'uppercase',
  },
  simConfirmDangerAction: {
    flex: 1,
    maxWidth: 190,
  },
  logToggleButton: {
    marginTop: 10,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(107, 219, 255, 0.28)',
    backgroundColor: 'rgba(14, 165, 233, 0.08)',
    paddingHorizontal: 12,
  },
  logToggleText: {
    color: '#7DEBFF',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
});

function LogEntryRow({ entry }: { entry: GameState['logs'][number] }) {
  const theme = useSystemTheme();
  const [expanded, setExpanded] = useState(false);
  const color = {
    SYS: theme.text,
    ACK: '#5BFFA0',
    ERR: '#FF3A5C',
    AI: theme.secondary,
    RANK: '#FFD24D',
    USER: theme.text,
  }[entry.type];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${expanded ? 'Collapse' : 'Expand'} log entry ${entry.type}`}
      accessibilityState={{ expanded }}
      onPress={() => setExpanded((current) => !current)}
      style={({ pressed }) => [
        styles.logEntryRow,
        pressed && styles.buttonPressed,
      ]}
    >
      <Text style={styles.logEntryTime}>{formatTime(entry.timestamp)}</Text>
      <Text style={[styles.logEntryText, { color }]} numberOfLines={expanded ? undefined : 2}>
        <Text style={{ color }}>{'>'} </Text>
        {entry.text}
      </Text>
    </Pressable>
  );
}
