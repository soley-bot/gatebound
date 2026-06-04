import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Panel } from './ShellPrimitives';
import { useSystemTheme } from './SystemThemeProvider';

type Props = {
  title: string;
  summary?: string;
  meta?: string;
  defaultOpen?: boolean;
  animate?: boolean;
  children: ReactNode;
};

export function DisclosurePanel({
  title,
  summary,
  meta,
  defaultOpen = false,
  animate = true,
  children,
}: Props) {
  const [open, setOpen] = useState(defaultOpen);
  const theme = useSystemTheme();

  return (
    <Panel compact animate={animate}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((current) => !current)}
        style={({ pressed }) => [styles.header, pressed && styles.headerPressed]}
      >
        <View style={styles.headerCopy}>
          <Text style={[styles.title, { color: theme.text }]}>[ {title} ]</Text>
          {summary ? <Text style={[styles.summary, { color: theme.textMuted }]} numberOfLines={2}>{summary}</Text> : null}
        </View>
        <View style={[styles.statePill, { borderColor: theme.accentSoft, borderRadius: theme.panelRadius }, open && { backgroundColor: theme.accentDim, borderColor: theme.accentGlow }]}>
          <Text style={[styles.stateText, { color: open ? theme.accent : theme.textMuted }]}>{open ? 'OPEN' : 'VIEW'}</Text>
        </View>
        {meta ? <Text style={[styles.meta, { color: theme.secondary }]} numberOfLines={1}>{meta}</Text> : null}
      </Pressable>
      {open ? <View style={[styles.body, { borderTopColor: theme.accentSoft }]}>{children}</View> : null}
    </Panel>
  );
}

const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  headerPressed: {
    opacity: 0.72,
  },
  headerCopy: {
    flex: 1,
    gap: 4,
    minWidth: 0,
  },
  title: {
    color: '#C8F2FF',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 10,
    letterSpacing: 0,
    textTransform: 'uppercase',
  },
  summary: {
    color: 'rgba(219, 243, 255, 0.64)',
    fontFamily: 'JetBrainsMono_400Regular',
    fontSize: 10,
    lineHeight: 15,
  },
  statePill: {
    borderColor: 'rgba(125, 211, 252, 0.32)',
    borderWidth: 1,
    minWidth: 54,
    paddingHorizontal: 7,
    paddingVertical: 5,
  },
  statePillOpen: {
    backgroundColor: 'rgba(91, 255, 160, 0.12)',
    borderColor: 'rgba(91, 255, 160, 0.42)',
  },
  stateText: {
    color: '#BAE6FD',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 9,
    letterSpacing: 0,
    textAlign: 'center',
  },
  stateTextOpen: {
    color: '#5BFFA0',
  },
  meta: {
    color: '#FDE68A',
    fontFamily: 'JetBrainsMono_700Bold',
    fontSize: 9,
    letterSpacing: 0,
    maxWidth: 72,
    textAlign: 'right',
  },
  body: {
    borderTopColor: 'rgba(107, 219, 255, 0.18)',
    borderTopWidth: 1,
    gap: 10,
    marginTop: 12,
    paddingTop: 12,
  },
});
