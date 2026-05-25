import { StyleSheet, Text, View } from 'react-native';

import { ClassPathEmblem, MomentBackdrop } from '../system-assets';

type Props = {
  level: number;
  rank: string;
};

export function LevelMomentHeader({ level, rank }: Props) {
  return (
    <MomentBackdrop tone="reward" style={styles.backdrop}>
      <View style={styles.row}>
        <ClassPathEmblem revealed label={`LV ${level}`} size={70} />
        <View style={styles.copy}>
          <Text style={styles.eyebrow}>NOTIFICATION</Text>
          <Text style={styles.title}>LEVEL UP</Text>
          <Text style={styles.subtitle}>LV. {String(level).padStart(2, '0')} / {rank}-RANK SIGNAL CONFIRMED</Text>
        </View>
      </View>
    </MomentBackdrop>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    width: '100%',
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 14,
  },
  copy: {
    flex: 1,
    gap: 3,
  },
  eyebrow: {
    color: '#FDE68A',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 10,
    letterSpacing: 1,
  },
  title: {
    color: '#FFF7D6',
    fontFamily: 'ChakraPetch_700Bold',
    fontSize: 30,
    letterSpacing: 0,
  },
  subtitle: {
    color: 'rgba(253, 230, 138, 0.76)',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 10,
    letterSpacing: 0.6,
  },
});
