import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { styles } from '../appStyles';
import { BracketLabel, formatTime } from '../components/app-shell/HudPrimitives';
import { DangerButton, Panel } from '../components/app-shell/ShellPrimitives';
import type { GameState } from '../system';

export function LogScreen({
  game,
  onTriggerPenalty,
}: {
  game: GameState;
  onTriggerPenalty: () => void;
}) {
  const [confirmReset, setConfirmReset] = useState(false);
  const pendingCount = game.quests.filter((quest) => quest.status === 'pending').length;

  function handleConfirmReset() {
    onTriggerPenalty();
    setConfirmReset(false);
  }

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.screenContent}>
      <Panel>
        <View style={styles.logPanelHeader}>
          <BracketLabel>SYSTEM / MESSAGE / LOG</BracketLabel>
        </View>
        <View style={styles.logList}>
          {game.logs.map((entry) => (
            <LogEntryRow key={entry.id} entry={entry} />
          ))}
        </View>
      </Panel>

      <Panel>
        <View style={styles.simPanelInner}>
          <BracketLabel danger>RESET / TOOLS</BracketLabel>
          <Text style={styles.simDescription}>
            FOR LOCAL BETA TESTING ONLY.{'\n'}
            RUN DAILY RESET TO APPLY PENALTIES FOR UNFINISHED QUESTS.{'\n'}
            PENDING QUESTS DETECTED: {pendingCount}
          </Text>
          {confirmReset ? (
            <View style={localStyles.simConfirmBox}>
              <Text style={localStyles.simConfirmTitle}>CONFIRM DAILY RESET</Text>
              <Text style={localStyles.simConfirmText}>
                This will apply failure penalties to {pendingCount} pending {pendingCount === 1 ? 'quest' : 'quests'}.
              </Text>
              <View style={localStyles.simConfirmActions}>
                <Pressable onPress={() => setConfirmReset(false)} style={localStyles.simCancelButton}>
                  <Text style={localStyles.simCancelButtonText}>Cancel</Text>
                </Pressable>
                <View style={localStyles.simConfirmDangerAction}>
                  <DangerButton label="Apply reset" onPress={handleConfirmReset} />
                </View>
              </View>
            </View>
          ) : (
            <View style={styles.simSingleButtonRow}>
              <DangerButton label="Run daily reset" onPress={() => setConfirmReset(true)} />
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
});

function LogEntryRow({ entry }: { entry: GameState['logs'][number] }) {
  const color = {
    SYS: '#C8F2FF',
    ACK: '#5BFFA0',
    ERR: '#FF3A5C',
    AI: '#C4B5FD',
    RANK: '#FFD24D',
    USER: '#DBF3FF',
  }[entry.type];

  return (
    <View style={styles.logEntryRow}>
      <Text style={styles.logEntryTime}>{formatTime(entry.timestamp)}</Text>
      <Text style={[styles.logEntryText, { color }]}>
        <Text style={{ color }}>{'>'} </Text>
        {entry.text}
      </Text>
    </View>
  );
}
