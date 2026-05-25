import { StyleSheet, Text, View } from 'react-native';

import type { ShareCardData } from '../../shareCard';
import { MomentBackdrop } from '../system-assets';
import { ShareCardMomentMark } from './ShareCardMomentMark';

type Props = {
  card: ShareCardData;
};

export function DirectiveMomentBanner({ card }: Props) {
  if (card.kind !== 'boss_clear' && card.kind !== 'title_unlocked') return null;

  return (
    <MomentBackdrop tone={card.kind === 'boss_clear' ? 'boss' : 'reward'} style={styles.backdrop}>
      <View style={styles.row}>
        <ShareCardMomentMark kind={card.kind} titleLine={card.titleLine} size={54} />
        <View style={styles.copy}>
          <Text style={styles.label}>{card.label}</Text>
          <Text style={styles.headline} numberOfLines={2}>
            {card.headline}
          </Text>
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
    gap: 12,
  },
  copy: {
    flex: 1,
    gap: 3,
  },
  label: {
    color: '#FDE68A',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 9,
    letterSpacing: 0.7,
  },
  headline: {
    color: '#E0F2FE',
    fontFamily: 'ChakraPetch_700Bold',
    fontSize: 17,
    letterSpacing: 0,
    lineHeight: 20,
  },
});
