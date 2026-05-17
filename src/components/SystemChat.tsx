import { useEffect, useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View, StyleSheet } from 'react-native';
import { syncSystemChat } from '../sync';
import { GameState, Quest, SkillKey, buildSystemContext } from '../system';
import { buildCompactAiPayload } from '../systemDirector';
import { normalizeChatResponse, type ChatAction } from '../chatActions';
import { MessageBubble, TypingBubble } from './chat/MessageBubble';
import { PanelCorners } from './chat/PanelCorners';
import { quickIntents } from './chat/quickIntents';
import type { ChatMessage } from './chat/types';

function makeId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function SystemChat({
  game,
  onKeyboardChange,
  onOpenQuest,
  onRequestSkillUse,
}: {
  game: GameState;
  onKeyboardChange?: (open: boolean) => void;
  onOpenQuest?: (quest: Quest) => void;
  onRequestSkillUse?: (skillKey: SkillKey, questId?: string) => void;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [pending, setPending] = useState(false);
  const [input, setInput] = useState('');
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const scrollRef = useRef<ScrollView>(null);
  const context = buildSystemContext(game);

  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardDidShow', (event) => {
      setKeyboardHeight(event.endCoordinates.height);
      onKeyboardChange?.(true);
      scrollToEnd();
    });
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardHeight(0);
      onKeyboardChange?.(false);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
      onKeyboardChange?.(false);
    };
  }, [onKeyboardChange]);

  const scrollToEnd = () => {
    requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
  };

  const localReply = (text: string, intent: string) => {
    const quest = context.activeQuests[0];
    const protocol = context.protocol;
    const normalized = text.trim().toLowerCase();
    const isGreeting = /^(hi|hello|hey|yo|sup|start)$/.test(normalized);
    const personaKey = context.persona.key;
    const tone = {
      MONARCH: {
        opener: "I'm here. We'll keep this simple and decisive.",
        quest: "Yes. Your current target is clear.",
        review: "Good. Let's look at the block without making it bigger than it is.",
        general: "I can work with that.",
      },
      TACTICIAN: {
        opener: "I'm here. Tell me what's happening, or I can pick the next move from your quests.",
        quest: "Yes. The current target is workable if we reduce it to one proof step.",
        review: "Good. The block is probably not effort, it is an unclear next move.",
        general: "I hear you. Let's turn that into something you can actually prove today.",
      },
      MENTOR: {
        opener: "I'm here. We can talk normally, then choose one small next step.",
        quest: "Yes. Let's make the quest smaller and easier to start.",
        review: "Good. No spiral. We only need to find the next honest step.",
        general: "That makes sense. Let's ground it in one doable action.",
      },
      RIVAL: {
        opener: "I'm here. Say what is going on, and I'll help you make the next move count.",
        quest: "Yes. This quest is beatable if you stop trying to solve the whole thing at once.",
        review: "Good. Name the block, cut it down, and take the point back.",
        general: "Alright. Don't overthink it. Convert this into one clean move.",
      },
    }[personaKey];

    if (intent === 'quest' && quest) {
      return {
        message: `${tone.quest} Start with the part you can finish clearly, not the whole quest. Use a note, timer, or photo so the app has something real to check.`,
        next_action: `Work on ${quest.title} for 15 minutes, then submit proof.`,
        action: {
          type: 'split_quest',
          label: 'Split quest',
          quest_id: quest.id,
        },
      };
    }

    if (intent === 'review') {
      return {
        message: `${tone.review} Pick one action small enough that you cannot argue with it. The goal is not a perfect comeback, it is one small restart with proof.`,
        next_action: 'Choose one action under 20 minutes and add proof.',
        action: {
          type: 'tomorrow_focus',
          label: 'Show focus',
          content: `Tomorrow: clear one small ${game.aiMemory.weakestStat} quest early, then protect one proof note.`,
        },
      };
    }

    if (isGreeting) {
      return {
        message: tone.opener,
        next_action: quest ? `Open ${quest.title} and submit proof.` : 'Create new quests.',
        action: quest ? {
          type: 'open_quest',
          label: 'Open quest',
          quest_id: quest.id,
        } : undefined,
      };
    }

    return {
      message: `${tone.general} In your current path, ${protocol.currentArc}, the useful version is the one that leaves proof instead of staying in your head.`,
      next_action: quest ? `Open ${quest.title} and complete the first clear step.` : 'Create new quests.',
      action: quest ? {
        type: 'draft_proof',
        label: 'Draft proof',
        quest_id: quest.id,
        content: `I worked on ${quest.title} by completing: `,
      } : undefined,
    };
  };

  const runChatAction = (message: ChatMessage) => {
    if (!message.action) return;
    const action = message.action;
    const quest = action.questId ? game.quests.find((item) => item.id === action.questId) : undefined;

    if (action.type === 'open_quest' && quest) {
      onOpenQuest?.(quest);
      return;
    }

    if (action.type === 'open_quest') {
      pushLocalActionResult('That quest is no longer open. Check the current quest list.');
      return;
    }

    if (action.type === 'split_quest' && quest) {
      onRequestSkillUse?.('BREAKDOWN', quest.id);
      pushLocalActionResult('Skill confirmation opened. Review MP cost before applying Breakdown.');
      return;
    }

    if (action.type === 'split_quest') {
      pushLocalActionResult('That quest can no longer be split. Choose a current pending quest.');
      return;
    }

    if (action.type === 'draft_proof') {
      setInput(getActionResultText(action));
      pushLocalActionResult('Proof draft placed in the message box. Edit it before submitting proof.');
      return;
    }

    if (action.type === 'explain_stat' || action.type === 'tomorrow_focus') {
      pushLocalActionResult(getActionResultText(action));
    }
  };

  const getActionResultText = (action: ChatAction) => {
    const content = action.content?.trim();
    return content || action.label || 'Action ready.';
  };

  const pushLocalActionResult = (text: string) => {
    setMessages((prev) => [
      ...prev,
      { id: makeId(), role: 'system', text, source: 'local', ts: Date.now() },
    ]);
    scrollToEnd();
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
        summary: [
          text,
          ...messages.slice(-4).map((message) => `${message.role}: ${message.text}`),
        ].join('\n'),
      });
      const res = await syncSystemChat(text, intent, payload);
      const reply = normalizeChatResponse(res ?? localReply(text, intent), game);
      setMessages((prev) => [
        ...prev,
        { id: makeId(), role: 'system', text: reply.message, nextAction: reply.next_action, action: reply.action, source: res ? 'ai' : 'local', ts: Date.now() },
      ]);
    } catch {
      const reply = normalizeChatResponse(localReply(text, intent), game);
      setMessages((prev) => [
        ...prev,
        { id: makeId(), role: 'system', text: reply.message, nextAction: reply.next_action, action: reply.action, source: 'local', ts: Date.now() },
      ]);
    } finally {
      setPending(false);
      scrollToEnd();
    }
  };

  const disabled = pending || input.trim().length === 0;
  const activeQuestCount = context.activeQuests.length;
  const arcName = context.protocol.currentArc || 'Starting path';
  const keyboardLift = keyboardHeight > 0
    ? Math.max(0, Math.min(Platform.OS === 'android' ? keyboardHeight - 28 : keyboardHeight * 0.28, 300))
    : 0;

  return (
    <KeyboardAvoidingView
      style={styles.keyboardContainer}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
    >
    <View style={[styles.container, keyboardLift > 0 && { paddingBottom: keyboardLift }]}>
      <View style={styles.listPanel}>
        <PanelCorners />
        <View style={styles.consoleHeader}>
          <View style={styles.consoleTitleBlock}>
            <Text style={styles.bracketLabel}>[ SYSTEM / CHAT ]</Text>
            <Text style={styles.subtitle} numberOfLines={1}>{context.persona.name} channel / {arcName}</Text>
          </View>
          <View style={styles.signalPill}>
            <Text style={styles.signalPillText}>{pending ? 'READING' : `${activeQuestCount} QUESTS`}</Text>
          </View>
        </View>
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
              <Text style={styles.emptyTitle}>Ask. The System converts it into action.</Text>
              <Text style={styles.bubbleText}>Type normally. The reply will connect to your quests, goals, and proof.</Text>
            </View>
          ) : null}
          {messages.map((m) => <MessageBubble key={m.id} message={m} onAction={runChatAction} />)}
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
        <View style={styles.composerRow}>
          <TextInput
            value={input}
            onChangeText={setInput}
            editable={!pending}
            multiline
            onFocus={() => keyboardHeight > 0 && onKeyboardChange?.(true)}
            placeholder="Type your message..."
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
              TX
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
    </KeyboardAvoidingView>
  );
}

const PANEL_BG = 'rgba(7, 24, 48, 0.84)';
const PANEL_BORDER = 'rgba(107, 219, 255, 0.34)';
const PRIMARY = '#38BDF8';
const TEXT = '#DBF3FF';
const LABEL = '#BAE6FD';

const styles = StyleSheet.create({
  keyboardContainer: {
    flex: 1,
  },
  container: {
    flex: 1,
    gap: 8,
    padding: 10,
  },
  bracketLabel: {
    color: LABEL,
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  subtitle: {
    color: 'rgba(219, 243, 255, 0.62)',
    fontFamily: 'JetBrainsMono_400Regular',
    fontSize: 10,
    lineHeight: 14,
  },
  listPanel: {
    position: 'relative',
    flex: 1,
    borderWidth: 1,
    borderColor: PANEL_BORDER,
    backgroundColor: PANEL_BG,
  },
  consoleHeader: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(107, 219, 255, 0.16)',
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  consoleTitleBlock: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  signalPill: {
    borderWidth: 1,
    borderColor: 'rgba(125, 211, 252, 0.28)',
    backgroundColor: 'rgba(56, 189, 248, 0.08)',
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  signalPillText: {
    color: PRIMARY,
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 9,
    fontWeight: '800',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'flex-end',
    padding: 10,
    gap: 7,
  },
  emptyState: {
    borderWidth: 1,
    borderColor: 'rgba(196, 181, 253, 0.36)',
    backgroundColor: 'rgba(2, 12, 26, 0.72)',
    padding: 10,
    gap: 5,
  },
  emptyTitle: {
    color: TEXT,
    fontFamily: 'ChakraPetch_700Bold',
    fontSize: 15,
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
    fontSize: 12,
    lineHeight: 17,
  },
  inputPanel: {
    position: 'relative',
    borderWidth: 1,
    borderColor: PANEL_BORDER,
    backgroundColor: PANEL_BG,
    padding: 8,
    gap: 7,
  },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 7,
  },
  input: {
    flex: 1,
    minHeight: 43,
    maxHeight: 74,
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
    gap: 6,
  },
  quickButton: {
    flex: 1,
    minHeight: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(125, 211, 252, 0.32)',
    backgroundColor: 'rgba(56, 189, 248, 0.1)',
    paddingHorizontal: 6,
    paddingVertical: 6,
  },
  quickText: {
    color: LABEL,
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 8,
    letterSpacing: 0.4,
    textAlign: 'center',
  },
  transmit: {
    width: 50,
    borderWidth: 1,
    borderColor: PRIMARY,
    backgroundColor: 'rgba(56, 189, 248, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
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
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 1.4,
    textAlign: 'center',
  },
  transmitTextDisabled: {
    color: 'rgba(186, 230, 253, 0.4)',
  },
});
