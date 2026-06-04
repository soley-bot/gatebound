import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ChatMessage } from './types';
import { useSystemTheme } from '../app-shell/SystemThemeProvider';

export function MessageBubble({
  message,
  onAction,
}: {
  message: ChatMessage;
  onAction?: (message: ChatMessage) => void;
}) {
  const theme = useSystemTheme();
  const isUser = message.role === 'user';

  return (
    <View style={[styles.row, isUser ? styles.rowRight : styles.rowLeft]}>
      <View
        style={[
          styles.bubble,
          isUser ? styles.bubbleUser : styles.bubbleSystem,
          message.error && styles.bubbleError,
          {
            backgroundColor: isUser ? theme.accentSoft : theme.surface,
            borderColor: message.error ? theme.danger : isUser ? theme.accentGlow : theme.secondary,
            borderLeftColor: message.error ? theme.danger : theme.accent,
            borderRadius: theme.frame === 'guide' ? 8 : theme.panelRadius,
            borderLeftWidth: isUser ? 1 : theme.frame === 'clash' ? 4 : 3,
          },
        ]}
      >
        <Text
          style={[
            styles.bubbleLabel,
            isUser ? styles.labelUser : styles.labelSystem,
            message.error && styles.labelError,
            { color: message.error ? theme.danger : isUser ? theme.accent : theme.secondary },
          ]}
        >
          {isUser ? 'YOU' : message.source === 'local' ? `${theme.surfaceNoun.toUpperCase()} / LOCAL` : `${theme.surfaceNoun.toUpperCase()} / REMOTE`}
        </Text>
        <Text style={[styles.bubbleText, { color: message.error ? theme.danger : theme.text }]}>{message.text}</Text>
        {message.nextAction ? (
          <View style={[styles.nextActionBox, { borderTopColor: theme.accentSoft }]}>
            <Text style={[styles.bubbleLabel, { color: theme.textMuted }]}>NEXT /</Text>
            <Text style={[styles.nextActionText, { color: theme.secondary }]}>{message.nextAction}</Text>
          </View>
        ) : null}
        {message.action && !isUser ? (
          <Pressable
            onPress={() => onAction?.(message)}
            style={({ pressed }) => [
              styles.actionButton,
              { borderColor: theme.accentGlow, backgroundColor: theme.accentSoft },
              pressed && styles.actionButtonPressed,
            ]}
          >
            <Text style={[styles.actionButtonText, { color: theme.accent }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
              {message.action.label}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

export function TypingBubble() {
  const theme = useSystemTheme();

  return (
    <View style={[styles.row, styles.rowLeft]}>
      <View
        style={[
          styles.bubble,
          styles.bubbleSystem,
          styles.bubbleTyping,
          {
            backgroundColor: theme.surface,
            borderColor: theme.secondary,
            borderLeftColor: theme.accent,
            borderRadius: theme.frame === 'guide' ? 8 : theme.panelRadius,
          },
        ]}
      >
        <Text style={[styles.bubbleLabel, { color: theme.secondary }]}>{theme.surfaceNoun.toUpperCase()} /</Text>
        <Text style={[styles.typingText, { color: theme.textMuted }]}>ANALYZING...</Text>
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
    maxWidth: '92%',
    borderWidth: 1,
    paddingVertical: 7,
    paddingHorizontal: 9,
    gap: 3,
    backgroundColor: 'rgba(2, 12, 26, 0.72)',
  },
  bubbleUser: {
    minWidth: 76,
  },
  bubbleSystem: {
    borderLeftWidth: 3,
  },
  bubbleError: {
  },
  bubbleTyping: {
    opacity: 0.85,
  },
  bubbleLabel: {
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  labelUser: {
  },
  labelSystem: {
  },
  labelError: {
  },
  bubbleText: {
    fontFamily: 'JetBrainsMono_400Regular',
    fontSize: 12,
    lineHeight: 17,
  },
  textError: {
  },
  nextActionBox: {
    marginTop: 6,
    borderTopWidth: 1,
    borderTopColor: 'rgba(107, 219, 255, 0.18)',
    paddingTop: 6,
    gap: 3,
  },
  nextActionText: {
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 11,
    lineHeight: 16,
  },
  actionButton: {
    marginTop: 6,
    minHeight: 34,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 9,
  },
  actionButtonPressed: {
    backgroundColor: 'rgba(56, 189, 248, 0.28)',
  },
  actionButtonText: {
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 10,
    letterSpacing: 1,
    textAlign: 'center',
  },
  typingText: {
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
});
