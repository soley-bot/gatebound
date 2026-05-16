import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { styles } from '../../appStyles';
import { SystemButton } from '../../components/app-shell/ShellPrimitives';
import { FlickerText, PanelIn } from '../../components/system';

export function BootSequence({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (step >= 3) {
      return;
    }

    const timer = setTimeout(() => {
      setStep((current) => current + 1);
    }, step === 0 ? 520 : 760);

    return () => clearTimeout(timer);
  }, [step]);

  return (
    <View style={styles.bootScreen}>
      <FlickerText style={styles.notificationRule}>[[ GATE SIGNAL FOUND ]]</FlickerText>
      {step >= 1 && step < 3 ? (
        <PanelIn>
          <Text style={styles.bootTitle}>CANDIDATE{'\n'}UNREGISTERED</Text>
        </PanelIn>
      ) : null}
      {step >= 2 && step < 3 ? (
        <PanelIn>
          <Text style={styles.bootQuest}>THE SYSTEM IS OBSERVING</Text>
        </PanelIn>
      ) : null}
      {step >= 3 ? (
        <PanelIn style={styles.bootAcceptModal}>
          <Text style={styles.bootModalLabel}>AWAKENING CONTRACT</Text>
          <Text style={styles.bootTitle}>GATEBOUND{'\n'}SYSTEM READY</Text>
          <Text style={styles.bootQuest}>[ FIRST GATE: COURAGE OF THE WEAK ]</Text>
          <Text style={styles.bootPrompt}>THE SYSTEM WILL START WATCHING</Text>
          <Text style={styles.bootModalCopy}>Starter quests will begin now. Later quests will improve from your proof, chat, wins, and misses.</Text>
          <SystemButton label="Start" onPress={onDone} />
        </PanelIn>
      ) : null}
    </View>
  );
}
