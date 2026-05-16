import { Text, View } from 'react-native';

import { styles } from '../../appStyles';

export function BracketLabel({ children, danger }: { children: React.ReactNode; danger?: boolean }) {
  return (
    <Text style={[styles.bracketLabel, danger && styles.bracketLabelDanger]}>
      [ {children} ]
    </Text>
  );
}

export function StripeDivider() {
  return (
    <View style={styles.stripeDivider}>
      {Array.from({ length: 32 }).map((_, index) => (
        <View key={index} style={styles.stripeMark} />
      ))}
    </View>
  );
}

export function formatTime(timestamp: number) {
  return new Intl.DateTimeFormat('en', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(timestamp));
}
