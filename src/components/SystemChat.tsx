import { useRef, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View, StyleSheet } from 'react-native';
import { syncSystemChat } from '../sync';

type Message = { id: string; role: 'user' | 'system'; text: string; ts: number; error?: boolean };

function makeId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function SystemChat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [pending, setPending] = useState(false);
  const [input, setInput] = useState('');
  const scrollRef = useRef<ScrollView>(null);

  const scrollToEnd = () => {
    requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
  };

  const onSubmit = async () => {
    const text = input.trim();
    if (!text || pending) return;
    const userMsg: Message = { id: makeId(), role: 'user', text, ts: Date.now() };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setPending(true);
    scrollToEnd();
    try {
      const res = await syncSystemChat(text);
      if (res && res.message) {
        setMessages((prev) => [...prev, { id: makeId(), role: 'system', text: res.message, ts: Date.now() }]);
      } else {
        setMessages((prev) => [
          ...prev,
          { id: makeId(), role: 'system', text: 'TRANSMISSION FAILED. The System could not respond.', ts: Date.now(), error: true },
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
          onPress={onSubmit}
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
