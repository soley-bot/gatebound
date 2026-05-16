import { StyleSheet, Text, View } from 'react-native';
import type { ChatMessage } from './types';

const PRIMARY = '#38BDF8';
const TEXT = '#DBF3FF';
const LABEL = '#BAE6FD';
const SYSTEM_ACCENT = '#C4B5FD';
const ERROR = '#FF5C72';
const ACCENT = '#6BDBFF';

export function MessageBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === 'user';

  return (
    <View style={[styles.row, isUser ? styles.rowRight : styles.rowLeft]}>
      <View
        style={[
          styles.bubble,
          isUser ? styles.bubbleUser : styles.bubbleSystem,
          message.error && styles.bubbleError,
        ]}
      >
        <Text
          style={[
            styles.bubbleLabel,
            isUser ? styles.labelUser : styles.labelSystem,
            message.error && styles.labelError,
          ]}
        >
          {isUser ? 'USER' : message.source === 'local' ? 'SYSTEM / LOCAL' : 'SYSTEM / AI'}
        </Text>
        <Text style={[styles.bubbleText, message.error && styles.textError]}>{message.text}</Text>
        {message.nextAction ? (
          <View style={styles.nextActionBox}>
            <Text style={styles.bubbleLabel}>NEXT ACTION /</Text>
            <Text style={styles.nextActionText}>{message.nextAction}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

export function TypingBubble() {
  return (
    <View style={[styles.row, styles.rowLeft]}>
      <View style={[styles.bubble, styles.bubbleSystem, styles.bubbleTyping]}>
        <Text style={[styles.bubbleLabel, styles.labelSystem]}>SYSTEM /</Text>
        <Text style={styles.typingText}>SYSTEM ANALYZING...</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    width: '100%',
    flexDirection: 'row',
  },
  rowLeft: {
    justifyContent: 'flex-start',
  },
  rowRight: {
    justifyContent: 'flex-end',
  },
  bubble: {
    maxWidth: '90%',
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 10,
    gap: 4,
    backgroundColor: 'rgba(2, 12, 26, 0.72)',
  },
  bubbleUser: {
    borderColor: PRIMARY,
    minWidth: 76,
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
  },
  bubbleSystem: {
    borderColor: SYSTEM_ACCENT,
    borderLeftWidth: 3,
    borderLeftColor: ACCENT,
  },
  bubbleError: {
    borderColor: ERROR,
    borderLeftColor: ERROR,
  },
  bubbleTyping: {
    opacity: 0.85,
  },
  bubbleLabel: {
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.4,
  },
  labelUser: {
    color: PRIMARY,
  },
  labelSystem: {
    color: SYSTEM_ACCENT,
  },
  labelError: {
    color: ERROR,
  },
  bubbleText: {
    color: TEXT,
    fontFamily: 'JetBrainsMono_400Regular',
    fontSize: 13,
    lineHeight: 18,
  },
  textError: {
    color: ERROR,
  },
  nextActionBox: {
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(107, 219, 255, 0.18)',
    paddingTop: 8,
    gap: 4,
  },
  nextActionText: {
    color: '#FDE68A',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 12,
    lineHeight: 17,
  },
  typingText: {
    color: LABEL,
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
});

