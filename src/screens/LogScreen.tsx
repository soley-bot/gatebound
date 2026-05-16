import { ScrollView, Text, View } from 'react-native';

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
            RUN DAILY RESET TO APPLY PENALTIES FOR UNFINISHED QUESTS.
          </Text>
          <View style={styles.simSingleButtonRow}>
            <DangerButton label="Run daily reset" onPress={onTriggerPenalty} />
          </View>
        </View>
      </Panel>
    </ScrollView>
  );
}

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
