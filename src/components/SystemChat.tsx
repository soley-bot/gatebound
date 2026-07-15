import { useEffect, useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View, StyleSheet } from 'react-native';
import { syncSystemChat } from '../sync';
import { GameState, Quest, SkillKey, StatKey, buildSystemContext } from '../system';
import { buildCompactAiPayload } from '../systemDirector';
import { normalizeChatResponse, type ChatAction } from '../chatActions';
import { MessageBubble, TypingBubble } from './chat/MessageBubble';
import { PanelCorners } from './chat/PanelCorners';
import { useSystemTheme } from './app-shell/SystemThemeProvider';
import { quickIntents } from './chat/quickIntents';
import type { ChatMessage } from './chat/types';

function makeId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

const STAT_LABELS: Record<StatKey, string> = {
  STR: 'strength',
  AGI: 'agility',
  VIT: 'vitality',
  INT: 'focus',
  SNS: 'awareness',
  CHA: 'presence',
};

const SAFE_CHAT_ACTIONS = ['open_quest', 'split_quest', 'draft_proof', 'tomorrow_focus'] as const;

function deterministicIndex(parts: Array<string | number | null | undefined>, length: number) {
  if (length <= 1) return 0;
  const source = parts.map((part) => String(part ?? '')).join('|');
  let hash = 0;
  for (let index = 0; index < source.length; index += 1) {
    hash = (hash * 31 + source.charCodeAt(index)) >>> 0;
  }
  return hash % length;
}

function getStatLabel(statKey: StatKey) {
  return STAT_LABELS[statKey] ?? statKey;
}

function getQuestUrgency(quest: Quest) {
  const hoursLeft = Math.max(0, (quest.dueAt - Date.now()) / (60 * 60 * 1000));
  if (hoursLeft <= 4) return 'reset is close';
  if (hoursLeft <= 10) return 'today still has room';
  return 'there is time, but not enough for vague work';
}

function pickLocalQuest(game: GameState, activeQuests: Quest[], intent: string, text: string) {
  if (activeQuests.length === 0) return undefined;
  const preferredStats = new Set(game.aiMemory.preferredQuestStats);
  const avoidedStats = new Set(game.aiMemory.avoidedQuestStats);
  const lowerText = text.toLowerCase();
  const wantsProof = /proof|submit|done|finish|evidence|complete/.test(lowerText) || intent === 'coach';
  const wantsBreakdown = /break|split|small|stuck|block|hard|overwhelm/.test(lowerText) || intent === 'quest' || intent === 'review';

  return [...activeQuests].sort((a, b) => {
    const score = (quest: Quest) => {
      let value = quest.stake * 10;
      value += quest.difficulty === 'boss' ? 16 : quest.difficulty === 'hard' ? 10 : quest.difficulty === 'normal' ? 4 : 0;
      value += quest.statKey === game.aiMemory.weakestStat ? 8 : 0;
      value += quest.statKey === game.aiMemory.strongestStat && wantsProof ? 5 : 0;
      value += preferredStats.has(quest.statKey) ? 4 : 0;
      value += avoidedStats.has(quest.statKey) && wantsBreakdown ? 6 : 0;
      value += Math.max(0, 8 - Math.floor(Math.max(0, quest.dueAt - Date.now()) / (60 * 60 * 1000)));
      return value;
    };
    const scoreDelta = score(b) - score(a);
    if (scoreDelta !== 0) return scoreDelta;
    return a.title.localeCompare(b.title);
  })[0];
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
  const theme = useSystemTheme();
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
    const quest = pickLocalQuest(game, context.activeQuests, intent, text);
    const protocol = context.protocol;
    const normalized = text.trim().toLowerCase();
    const isGreeting = /^(hi|hello|hey|yo|sup|start)$/.test(normalized);
    const activeQuestCount = context.activeQuests.length;
    const memory = game.aiMemory;
    const weakest = getStatLabel(memory.weakestStat);
    const strongest = getStatLabel(memory.strongestStat);
    const streakLine = game.proofStreak > 0 || game.dailyStreak > 0
      ? `Proof streak ${game.proofStreak}. Daily streak ${game.dailyStreak}.`
      : 'No streak pressure yet. The first clean proof matters most.';
    const proofSignal = memory.proofQualityTrend === 'strong'
      ? 'proof quality is a strength'
      : memory.proofQualityTrend === 'steady'
      ? 'proof quality is stabilizing'
      : memory.proofQualityTrend === 'weak'
      ? 'proof needs clearer detail'
      : 'proof signal is still forming';
    const blocker = memory.blockers[0] ?? memory.repeatedFailures[0] ?? memory.failureReasons[0] ?? `weakest signal is ${weakest}`;
    const questSignal = quest
      ? `${activeQuestCount} pending quest${activeQuestCount === 1 ? '' : 's'}; highest pressure is ${quest.title} (${getQuestUrgency(quest)}).`
      : 'No pending quest is open right now.';
    const variationSeed = [
      text,
      intent,
      protocol.currentArc,
      activeQuestCount,
      game.dailyStreak,
      game.proofStreak,
      memory.weakestStat,
      memory.strongestStat,
      quest?.id,
    ];
    const personaKey = context.persona.key;
    const tone = {
      MONARCH: {
        opener: ["System is here. We keep this simple and decisive.", "System online. One target, one proof mark.", "System has the room. No drama; execute the next visible move."],
        quest: ["Target selected. The move is smaller than the quest title.", "The quest is not the enemy. Vagueness is.", "System marks the highest-pressure quest first."],
        review: ["Block review accepted. We reduce the shape until it can move.", "The block is information, not a verdict.", "System will not reward a spiral. Name the obstruction and cut it down."],
        general: ["System can work with that.", "Signal received. Convert it into proof.", "Understood. Keep the next move physical enough to verify."],
      },
      TACTICIAN: {
        opener: ["System is here. Give the situation, or use the quest board.", "System has enough context to pick a next move.", "System ready. We solve the next ten minutes first."],
        quest: ["Current target is workable if it becomes one proof step.", "We do not need the whole quest solved. We need the first verified unit.", "The best tactical move is the quest with pressure and a short proof path."],
        review: ["The block is probably not effort. It is an unclear next move.", "Review mode: find the friction, then choose the smallest proof.", "The useful diagnosis is the one that changes the next action."],
        general: ["System hears it. Turn it into something provable today.", "Good signal. Now make it operational.", "That can become action if it ends in proof."],
      },
      MENTOR: {
        opener: ["System is here. Talk normally; we only need one honest next step.", "System ready. Start small enough that you can begin now.", "System is listening. We will not make this heavier than it needs to be."],
        quest: ["Let's make the quest smaller and easier to start.", "This quest can be approached gently, but it still needs proof.", "The useful version is the part you can finish without bargaining."],
        review: ["No spiral. We only need the next honest step.", "Review accepted. Pressure down, clarity up.", "The block gets smaller when the proof step gets specific."],
        general: ["That makes sense. Ground it in one doable action.", "System can hold that. Now choose one concrete proof.", "Start where resistance is lowest and honesty is highest."],
      },
      RIVAL: {
        opener: ["System is here. Say what is going on; make the next move count.", "System ready. Stop circling and take one clean point.", "System has the board. Pick the move you can prove."],
        quest: ["This quest is beatable if you stop fighting the whole thing at once.", "The highest-stake quest gets respect, not avoidance.", "Split the target, take the first point, then show proof."],
        review: ["Name the block, cut it down, and take the point back.", "The block does not get to become your whole day.", "Review mode: less argument, more verified motion."],
        general: ["Do not overthink it. Convert this into one clean move.", "System accepts the signal. Now earn a proof mark.", "Good. Make the action smaller than the resistance."],
      },
    }[personaKey];
    const pickTone = (key: keyof typeof tone) => tone[key][deterministicIndex([...variationSeed, key], tone[key].length)];
    const arcLine = `Current arc: ${protocol.currentArc}.`;
    const signalLine = `${questSignal} Strong signal: ${strongest}. Weak signal: ${weakest}. ${proofSignal}. ${streakLine}`;

    if (intent === 'quest' && quest) {
      const shouldSplit = quest.stake >= 3 || quest.statKey === memory.weakestStat || activeQuestCount > 2;
      const actionType: typeof SAFE_CHAT_ACTIONS[number] = shouldSplit ? 'split_quest' : 'open_quest';
      return {
        message: `${pickTone('quest')} ${arcLine} ${signalLine} Start with ${quest.title}, but define only the first proof mark.`,
        next_action: shouldSplit
          ? `Split ${quest.title}, then finish the first piece.`
          : `Open ${quest.title} and complete the first proof step.`,
        action: {
          type: actionType,
          label: shouldSplit ? 'Split quest' : 'Open quest',
          quest_id: quest.id,
        },
      };
    }

    if (intent === 'review') {
      const tomorrowTarget = quest ? `Start with ${quest.title}; keep ${weakest} small and let ${strongest} carry the proof.` : `Start with one small ${weakest} action, then protect proof.`;
      return {
        message: `${pickTone('review')} ${arcLine} Main friction: ${blocker}. ${signalLine} The answer is one action small enough that you cannot argue with it.`,
        next_action: quest ? `Open ${quest.title} or set tomorrow focus around it.` : 'Set tomorrow focus around one small proof action.',
        action: {
          type: 'tomorrow_focus',
          label: 'Tomorrow focus',
          content: `Tomorrow: ${tomorrowTarget}`,
        },
      };
    }

    if (isGreeting) {
      return {
        message: `${pickTone('opener')} ${arcLine} ${questSignal}`,
        next_action: quest ? `Open ${quest.title} and submit proof.` : 'Create the next Main Gate.',
        action: quest ? {
          type: 'open_quest',
          label: 'Open quest',
          quest_id: quest.id,
        } : undefined,
      };
    }

    if (quest && /proof|submit|done|finish|evidence|complete/.test(normalized)) {
      return {
        message: `${pickTone('general')} ${signalLine} Draft the proof in plain language: what changed, what you touched, and what is visible now.`,
        next_action: `Draft proof for ${quest.title}.`,
        action: {
          type: 'draft_proof',
          label: 'Draft proof',
          quest_id: quest.id,
          content: `I worked on ${quest.title}. Visible proof: `,
        },
      };
    }

    return {
      message: `${pickTone('general')} ${arcLine} ${signalLine} The useful version is the one that leaves proof instead of staying in your head.`,
      next_action: quest ? `Open ${quest.title} and complete the first clear step.` : 'Create the next Main Gate.',
      action: quest ? {
        type: 'open_quest',
        label: 'Open quest',
        quest_id: quest.id,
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
      <View
        style={[
          styles.listPanel,
          {
            borderColor: theme.accentGlow,
            backgroundColor: theme.panel,
            borderRadius: theme.panelRadius,
            borderLeftWidth: theme.frame === 'clash' ? 3 : 1,
          },
        ]}
      >
        <PanelCorners />
        <View style={[styles.consoleHeader, { borderBottomColor: theme.accentSoft }]}>
          <View style={styles.consoleTitleBlock}>
            <Text style={[styles.bracketLabel, { color: theme.text }]}>[ {theme.surfaceNoun.toUpperCase()} / CHAT ]</Text>
            <Text style={[styles.subtitle, { color: theme.textMuted }]} numberOfLines={1}>{context.persona.name} channel / {arcName}</Text>
          </View>
          <View style={[styles.signalPill, { borderColor: theme.accentGlow, backgroundColor: theme.accentSoft }]}>
            <Text style={[styles.signalPillText, { color: theme.accent }]}>{pending ? 'READING' : `${activeQuestCount} QUESTS`}</Text>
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
            <View style={[styles.emptyState, { borderColor: theme.secondary, backgroundColor: theme.surface, borderRadius: theme.panelRadius }]}>
              <Text style={[styles.bubbleLabel, { color: theme.secondary }]}>{theme.surfaceNoun.toUpperCase()} READY</Text>
              <Text style={[styles.emptyTitle, { color: theme.text }]}>Ask. The System converts it into action.</Text>
              <Text style={[styles.bubbleText, { color: theme.textMuted }]}>Type normally. The reply will connect to your quests, goals, and proof.</Text>
            </View>
          ) : null}
          {messages.map((m) => <MessageBubble key={m.id} message={m} onAction={runChatAction} />)}
          {pending && <TypingBubble />}
        </ScrollView>
      </View>

      <View
        style={[
          styles.inputPanel,
          {
            borderColor: theme.accentGlow,
            backgroundColor: theme.panel,
            borderRadius: theme.panelRadius,
          },
        ]}
      >
        <PanelCorners />
        <View style={styles.quickRow}>
          {quickIntents.map((intent) => (
            <Pressable
              key={intent.id}
              onPress={() => onSubmit(intent.prompt, intent.id)}
              disabled={pending}
              style={({ pressed }) => [
                styles.quickButton,
                { borderColor: theme.accentSoft, backgroundColor: theme.surface },
                pressed && { backgroundColor: theme.accentSoft },
              ]}
            >
              <Text style={[styles.quickText, { color: theme.textMuted }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.68}>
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
            placeholderTextColor={theme.textMuted}
            style={[
              styles.input,
              {
                borderColor: theme.accentSoft,
                backgroundColor: theme.surface,
                color: theme.text,
                borderRadius: theme.frame === 'guide' ? 8 : theme.panelRadius,
              },
            ]}
          />
          <Pressable
            onPress={() => onSubmit()}
            disabled={disabled}
            style={({ pressed }) => [
              styles.transmit,
              disabled && styles.transmitDisabled,
              {
                borderColor: disabled ? theme.accentSoft : theme.accent,
                backgroundColor: disabled ? theme.surface : theme.accentSoft,
                borderRadius: theme.frame === 'guide' ? 8 : theme.panelRadius,
              },
              pressed && !disabled && styles.transmitPressed,
            ]}
          >
            <Text
              style={[styles.transmitText, { color: disabled ? theme.textMuted : theme.accent }]}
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
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  signalPillText: {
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
    fontFamily: 'ChakraPetch_700Bold',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 1.4,
    textAlign: 'center',
  },
  transmitTextDisabled: {
  },
});
