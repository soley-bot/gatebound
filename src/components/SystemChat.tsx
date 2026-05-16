import { useRef, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View, StyleSheet } from 'react-native';
import { syncSystemChat } from '../sync';
import { GameState, buildSystemContext } from '../system';
import { buildCompactAiPayload } from '../systemDirector';
import { MessageBubble, TypingBubble } from './chat/MessageBubble';
import { PanelCorners } from './chat/PanelCorners';
import { quickIntents } from './chat/quickIntents';
import type { ChatMessage } from './chat/types';

function makeId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function SystemChat({ game }: { game: GameState }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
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
    const normalized = text.trim().toLowerCase();
    const isGreeting = /^(hi|hello|hey|yo|sup|start)$/.test(normalized);

    if (intent === 'quest' && quest) {
      return {
        message: `${persona} mode. Target: ${quest.title}. Start with the smallest proof step, then submit evidence before reset.`,
        next_action: `Start ${quest.title} for 15 minutes.`,
      };
    }

    if (intent === 'review') {
      return {
        message: `${persona} mode. The likely block is vague execution. Make the next move small enough to prove with one note, photo, or timer block.`,
        next_action: 'Choose one proof-backed action under 20 minutes.',
      };
    }

    if (isGreeting) {
      return {
        message: `${persona} mode. I hear you. I can answer normally, then anchor it to your current arc and next proof-backed move.`,
        next_action: quest ? `Open ${quest.title} and submit one proof artifact.` : 'Pull a quest cycle.',
      };
    }

    return {
      message: `${persona} mode. I read this against your current arc: ${protocol.currentArc}. Turn it into one small action that can leave proof today.`,
      next_action: quest ? `Open ${quest.title} and complete the first visible step.` : 'Pull a quest cycle.',
    };
  };

  const onSubmit = async (overrideText?: string, intent = 'coach') => {
    const text = (overrideText ?? input).trim();
    if (!text || pending) return;
    const userMsg: ChatMessage = { id: makeId(), role: 'user', text, ts: Date.now() };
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
      setMessages((prev) => [
        ...prev,
        { id: makeId(), role: 'system', text: reply.message, nextAction: reply.next_action, source: res ? 'ai' : 'local', ts: Date.now() },
      ]);
    } catch {
      const reply = localReply(text, intent);
      setMessages((prev) => [
        ...prev,
        { id: makeId(), role: 'system', text: reply.message, nextAction: reply.next_action, source: 'local', ts: Date.now() },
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
        <PanelCorners />
        <Text style={styles.bracketLabel}>[ SYSTEM / DIALOG ]</Text>
        <Text style={styles.subtitle}>Direct channel to The System.</Text>
      </View>

      <View style={styles.listPanel}>
        <PanelCorners />
        <ScrollView
          ref={scrollRef}
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          onContentSizeChange={scrollToEnd}
          showsVerticalScrollIndicator={false}
        >
          {messages.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.bubbleLabel}>SYSTEM READY</Text>
              <Text style={styles.emptyTitle}>{context.persona.name} channel online.</Text>
              <Text style={styles.bubbleText}>Ask normally. The System will translate it into the next proof-backed move.</Text>
            </View>
          ) : null}
          {messages.map((m) => <MessageBubble key={m.id} message={m} />)}
          {pending && <TypingBubble />}
        </ScrollView>
      </View>

      <View style={styles.inputPanel}>
        <PanelCorners />
        <View style={styles.quickRow}>
          {quickIntents.map((intent) => (
            <Pressable
              key={intent.id}
              onPress={() => onSubmit(intent.prompt, intent.id)}
              disabled={pending}
              style={({ pressed }) => [styles.quickButton, pressed && styles.transmitPressed]}
            >
              <Text style={styles.quickText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.68}>
                {intent.label}
              </Text>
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
          <Text
            style={[styles.transmitText, disabled && styles.transmitTextDisabled]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.68}
          >
            TRANSMIT
          </Text>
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

const styles = StyleSheet.create({
  container: {
    flex: 1,
    gap: 10,
    padding: 12,
  },
  header: {
    position: 'relative',
    borderWidth: 1,
    borderColor: PANEL_BORDER,
    backgroundColor: PANEL_BG,
    paddingVertical: 10,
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
    flexGrow: 1,
    justifyContent: 'flex-end',
    padding: 12,
    gap: 8,
  },
  emptyState: {
    borderWidth: 1,
    borderColor: 'rgba(196, 181, 253, 0.36)',
    backgroundColor: 'rgba(2, 12, 26, 0.72)',
    padding: 12,
    gap: 6,
  },
  emptyTitle: {
    color: TEXT,
    fontFamily: 'ChakraPetch_700Bold',
    fontSize: 17,
    fontWeight: '900',
  },
  bubbleLabel: {
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.4,
  },
  bubbleText: {
    color: TEXT,
    fontFamily: 'JetBrainsMono_400Regular',
    fontSize: 13,
    lineHeight: 18,
  },
  inputPanel: {
    position: 'relative',
    borderWidth: 1,
    borderColor: PANEL_BORDER,
    backgroundColor: PANEL_BG,
    padding: 10,
    gap: 8,
  },
  input: {
    minHeight: 48,
    maxHeight: 96,
    borderWidth: 1,
    borderColor: 'rgba(107, 219, 255, 0.22)',
    backgroundColor: 'rgba(2, 12, 26, 0.72)',
    color: TEXT,
    fontFamily: 'JetBrainsMono_400Regular',
    fontSize: 13,
    lineHeight: 18,
    paddingHorizontal: 10,
    paddingVertical: 7,
    textAlignVertical: 'top',
  },
  quickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  quickButton: {
    minHeight: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(125, 211, 252, 0.32)',
    backgroundColor: 'rgba(56, 189, 248, 0.1)',
    paddingHorizontal: 9,
    paddingVertical: 7,
  },
  quickText: {
    color: LABEL,
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 9,
    letterSpacing: 0.8,
    textAlign: 'center',
  },
  transmit: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: PRIMARY,
    backgroundColor: 'rgba(56, 189, 248, 0.16)',
    paddingVertical: 9,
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
    letterSpacing: 1.4,
    textAlign: 'center',
  },
  transmitTextDisabled: {
    color: 'rgba(186, 230, 253, 0.4)',
  },
});
