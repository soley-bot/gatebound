import { useRef, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View, StyleSheet } from 'react-native';
import { syncSystemChat } from '../sync';
import { GameState, buildCompactAiPayload, buildSystemContext } from '../system';

type Message = { id: string; role: 'user' | 'system'; text: string; ts: number; nextAction?: string; error?: boolean };

const quickIntents = [
  { id: 'coach', label: 'NEXT MOVE', prompt: 'What should I do next right now?' },
  { id: 'quest', label: 'QUEST HELP', prompt: 'Break down my most important active quest.' },
  { id: 'review', label: 'FAILURE REVIEW', prompt: 'Review what is most likely blocking me today.' },
] as const;

function makeId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function SystemChat({ game }: { game: GameState }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [pending, setPending] = useState(false);
  const [input, setInput] = useState('');
  const scrollRef = useRef<ScrollView>(null);
  const context = buildSystemContext(game);

  const scrollToEnd = () => {
    requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
  };

  const localReply = (text: string, intent: string) => {
    const quest = context.activeQuests[0];
    const persona = context.persona.name.toUpperCase();
    const protocol = context.protocol;

    if (intent === 'quest' && quest) {
      return {
        message: `${persona} MODE. ${protocol.playerClass}, your target is ${quest.title}. Do the smallest visible proof step first, then submit evidence before the reset window closes.`,
        next_action: `Start ${quest.title} for 15 minutes.`,
      };
    }

    if (intent === 'review') {
      return {
        message: `${persona} MODE. The likely weakness is not motivation; it is vague execution. Reduce the next action until it can be proven in one screenshot, note, or timer block.`,
        next_action: 'Choose one proof-backed action under 20 minutes.',
      };
    }

    return {
      message: `${persona} MODE. ${protocol.currentArc}. Rank ${context.rank}, level ${context.level}. Clear one pending objective and create proof now.`,
      next_action: quest ? `Open ${quest.title}.` : 'Pull a quest cycle.',
    };
  };

  const onSubmit = async (overrideText?: string, intent = 'coach') => {
    const text = (overrideText ?? input).trim();
    if (!text || pending) return;
    const userMsg: Message = { id: makeId(), role: 'user', text, ts: Date.now() };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setPending(true);
    scrollToEnd();
    try {
      const payload = buildCompactAiPayload(game, 'chat', {
        type: 'user_message',
        summary: text,
      });
      const res = await syncSystemChat(text, intent, payload);
      const reply = res ?? localReply(text, intent);
      if (reply.message) {
        setMessages((prev) => [...prev, { id: makeId(), role: 'system', text: reply.message, nextAction: reply.next_action, ts: Date.now() }]);
      } else {
        setMessages((prev) => [
          ...prev,
          { id: makeId(), role: 'system', text: reply.message, nextAction: reply.next_action, ts: Date.now() },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { id: makeId(), role: 'system', text: 'TRANSMISSION FAILED. The System could not respond.', ts: Date.now(), error: true },
      ]);
    } finally {
      setPending(false);
      scrollToEnd();
    }
  };

  const disabled = pending || input.trim().length === 0;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.cornerTL} />
        <View style={styles.cornerTR} />
        <View style={styles.cornerBL} />
        <View style={styles.cornerBR} />
        <Text style={styles.bracketLabel}>[ SYSTEM / DIALOG ]</Text>
        <Text style={styles.subtitle}>Direct channel to The System.</Text>
      </View>

      <View style={styles.listPanel}>
        <View style={styles.cornerTL} />
        <View style={styles.cornerTR} />
        <View style={styles.cornerBL} />
        <View style={styles.cornerBR} />
        <ScrollView
          ref={scrollRef}
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          onContentSizeChange={scrollToEnd}
        >
          {messages.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.bubbleLabel}>PERSONA / {context.persona.name.toUpperCase()}</Text>
              <Text style={styles.bubbleText}>{context.protocol.playerClass.toUpperCase()} / {context.protocol.currentArc}</Text>
              <Text style={styles.bubbleText}>{context.persona.archetype.toUpperCase()} / {context.persona.chatDirective}</Text>
            </View>
          ) : null}
          {messages.map((m) => {
            const isUser = m.role === 'user';
            return (
              <View key={m.id} style={[styles.row, isUser ? styles.rowRight : styles.rowLeft]}>
                <View
                  style={[
                    styles.bubble,
                    isUser ? styles.bubbleUser : styles.bubbleSystem,
                    m.error && styles.bubbleError,
                  ]}
                >
                  <Text
                    style={[
                      styles.bubbleLabel,
                      isUser ? styles.labelUser : styles.labelSystem,
                      m.error && styles.labelError,
                    ]}
                  >
                    {isUser ? 'USER /' : 'SYSTEM /'}
                  </Text>
                  <Text style={[styles.bubbleText, m.error && styles.textError]}>{m.text}</Text>
                  {m.nextAction ? (
                    <View style={styles.nextActionBox}>
                      <Text style={styles.bubbleLabel}>NEXT ACTION /</Text>
                      <Text style={styles.nextActionText}>{m.nextAction}</Text>
                    </View>
                  ) : null}
                </View>
              </View>
            );
          })}
          {pending && (
            <View style={[styles.row, styles.rowLeft]}>
              <View style={[styles.bubble, styles.bubbleSystem, styles.bubbleTyping]}>
                <Text style={[styles.bubbleLabel, styles.labelSystem]}>SYSTEM /</Text>
                <Text style={styles.typingText}>SYSTEM ANALYZING...</Text>
              </View>
            </View>
          )}
        </ScrollView>
      </View>

      <View style={styles.inputPanel}>
        <View style={styles.cornerTL} />
        <View style={styles.cornerTR} />
        <View style={styles.cornerBL} />
        <View style={styles.cornerBR} />
        <View style={styles.quickRow}>
          {quickIntents.map((intent) => (
            <Pressable
              key={intent.id}
              onPress={() => onSubmit(intent.prompt, intent.id)}
              disabled={pending}
              style={({ pressed }) => [styles.quickButton, pressed && styles.transmitPressed]}
            >
              <Text style={styles.quickText}>{intent.label}</Text>
            </Pressable>
          ))}
        </View>
        <TextInput
          value={input}
          onChangeText={setInput}
          editable={!pending}
          multiline
          placeholder="ENTER TRANSMISSION..."
          placeholderTextColor="rgba(186, 230, 253, 0.42)"
          style={styles.input}
        />
        <Pressable
          onPress={() => onSubmit()}
          disabled={disabled}
          style={({ pressed }) => [
            styles.transmit,
            disabled && styles.transmitDisabled,
            pressed && !disabled && styles.transmitPressed,
          ]}
        >
          <Text style={[styles.transmitText, disabled && styles.transmitTextDisabled]}>TRANSMIT</Text>
        </Pressable>
      </View>
    </View>
  );
}

const PANEL_BG = 'rgba(7, 24, 48, 0.84)';
const PANEL_BORDER = 'rgba(107, 219, 255, 0.34)';
const PRIMARY = '#38BDF8';
const TEXT = '#DBF3FF';
const LABEL = '#BAE6FD';
const SYSTEM_ACCENT = '#C4B5FD';
const ERROR = '#FF5C72';
const ACCENT = '#6BDBFF';

const cornerBase = {
  position: 'absolute' as const,
  width: 10,
  height: 10,
  borderColor: ACCENT,
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    gap: 12,
    padding: 12,
  },
  header: {
    position: 'relative',
    borderWidth: 1,
    borderColor: PANEL_BORDER,
    backgroundColor: PANEL_BG,
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 4,
  },
  bracketLabel: {
    color: LABEL,
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  subtitle: {
    color: 'rgba(219, 243, 255, 0.62)',
    fontFamily: 'JetBrainsMono_400Regular',
    fontSize: 11,
    lineHeight: 16,
  },
  listPanel: {
    position: 'relative',
    flex: 1,
    borderWidth: 1,
    borderColor: PANEL_BORDER,
    backgroundColor: PANEL_BG,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 12,
    gap: 10,
  },
  emptyState: {
    borderWidth: 1,
    borderColor: 'rgba(196, 181, 253, 0.36)',
    backgroundColor: 'rgba(2, 12, 26, 0.72)',
    padding: 12,
    gap: 6,
  },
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
    maxWidth: '82%',
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 10,
    gap: 4,
    backgroundColor: 'rgba(2, 12, 26, 0.72)',
  },
  bubbleUser: {
    borderColor: PRIMARY,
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
  inputPanel: {
    position: 'relative',
    borderWidth: 1,
    borderColor: PANEL_BORDER,
    backgroundColor: PANEL_BG,
    padding: 12,
    gap: 10,
  },
  input: {
    minHeight: 60,
    maxHeight: 140,
    borderWidth: 1,
    borderColor: 'rgba(107, 219, 255, 0.22)',
    backgroundColor: 'rgba(2, 12, 26, 0.72)',
    color: TEXT,
    fontFamily: 'JetBrainsMono_400Regular',
    fontSize: 13,
    lineHeight: 18,
    paddingHorizontal: 10,
    paddingVertical: 8,
    textAlignVertical: 'top',
  },
  quickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  quickButton: {
    borderWidth: 1,
    borderColor: 'rgba(125, 211, 252, 0.32)',
    backgroundColor: 'rgba(56, 189, 248, 0.1)',
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  quickText: {
    color: LABEL,
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 10,
    letterSpacing: 1.1,
  },
  transmit: {
    borderWidth: 1,
    borderColor: PRIMARY,
    backgroundColor: 'rgba(56, 189, 248, 0.16)',
    paddingVertical: 10,
    alignItems: 'center',
  },
  transmitPressed: {
    backgroundColor: 'rgba(56, 189, 248, 0.32)',
  },
  transmitDisabled: {
    borderColor: 'rgba(107, 219, 255, 0.22)',
    backgroundColor: 'rgba(7, 24, 48, 0.5)',
  },
  transmitText: {
    color: PRIMARY,
    fontFamily: 'ChakraPetch_700Bold',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 2,
  },
  transmitTextDisabled: {
    color: 'rgba(186, 230, 253, 0.4)',
  },
  cornerTL: {
    ...cornerBase,
    top: -1,
    left: -1,
    borderTopWidth: 2,
    borderLeftWidth: 2,
  },
  cornerTR: {
    ...cornerBase,
    top: -1,
    right: -1,
    borderTopWidth: 2,
    borderRightWidth: 2,
  },
  cornerBL: {
    ...cornerBase,
    bottom: -1,
    left: -1,
    borderBottomWidth: 2,
    borderLeftWidth: 2,
  },
  cornerBR: {
    ...cornerBase,
    bottom: -1,
    right: -1,
    borderBottomWidth: 2,
    borderRightWidth: 2,
  },
});
