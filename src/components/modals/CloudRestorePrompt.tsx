import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Overlay, Panel, SystemButton } from '../app-shell/ShellPrimitives';
import { useSystemTheme } from '../app-shell/SystemThemeProvider';
import { PanelIn, SystemIcon } from '../system';

type SummaryValue = string | readonly string[];
type CloudRestorePromptMode = 'restore' | 'conflict';

export type CloudRestorePromptProps = {
  mode?: CloudRestorePromptMode;
  uploadedAt: Date | string | number;
  localSummary: SummaryValue;
  cloudSummary: SummaryValue;
  onRestore: () => void;
  onBackupLocal: () => void;
  onClose: () => void;
  required?: boolean;
};

export function CloudRestorePrompt({
  mode = 'restore',
  uploadedAt,
  localSummary,
  cloudSummary,
  onRestore,
  onBackupLocal,
  onClose,
  required = false,
}: CloudRestorePromptProps) {
  const theme = useSystemTheme();
  const isConflict = mode === 'conflict';

  return (
    <Overlay onClose={required ? () => undefined : onClose} dimColor="rgba(0, 10, 25, 0.9)">
      <PanelIn style={[styles.modal, { borderRadius: theme.panelRadius }]}>
        <View style={styles.header}>
          <View
            style={[
              styles.iconFrame,
              {
                borderColor: theme.accentGlow,
                backgroundColor: theme.accentDim,
                shadowColor: theme.shadow,
                borderRadius: theme.panelRadius,
              },
            ]}
          >
            <SystemIcon name="cloud-sync" size={22} color={theme.text} />
          </View>
          <View style={styles.headerCopy}>
            <Text style={[styles.kicker, { color: theme.accent }]}>{isConflict ? 'CLOUD CONFLICT FOUND' : 'CLOUD BACKUP FOUND'}</Text>
            <Text style={[styles.title, { color: theme.text, textShadowColor: theme.accentGlow }]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.72}>
              {isConflict ? 'Choose progress source' : 'Restore saved progress?'}
            </Text>
          </View>
          {!required ? (
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close cloud restore prompt"
              hitSlop={8}
              style={({ pressed }) => [
                styles.closeButton,
                {
                  borderColor: theme.accentSoft,
                  backgroundColor: theme.surface,
                  borderRadius: theme.panelRadius,
                },
                pressed && styles.pressed,
              ]}
            >
              <Text style={[styles.closeButtonText, { color: theme.text }]}>X</Text>
            </Pressable>
          ) : null}
        </View>

        <Panel compact>
          <View style={styles.backupMetaRow}>
            <Text style={[styles.metaLabel, { color: theme.textMuted }]}>UPLOADED</Text>
            <Text style={[styles.metaValue, { color: theme.text }]}>{formatUploadedAt(uploadedAt)}</Text>
          </View>
          <View style={styles.summaryGrid}>
            <SummaryBlock label="THIS DEVICE" value={localSummary} />
            <SummaryBlock label="CLOUD" value={cloudSummary} accent />
          </View>
        </Panel>

        <View style={styles.actions}>
          <SystemButton label={isConflict ? 'Continue cloud progress' : 'Continue cloud'} onPress={onRestore} flush />
          <View style={styles.secondaryActions}>
            <ActionButton label="Use this device progress" onPress={onBackupLocal} />
          </View>
        </View>
      </PanelIn>
    </Overlay>
  );
}

function SummaryBlock({
  label,
  value,
  accent,
}: {
  label: string;
  value: SummaryValue;
  accent?: boolean;
}) {
  const theme = useSystemTheme();
  const lines = Array.isArray(value) ? value : [value];

  return (
    <View
      style={[
        styles.summaryBlock,
        {
          borderColor: accent ? theme.secondarySoft : theme.accentSoft,
          backgroundColor: accent ? theme.secondarySoft : theme.surface,
          borderRadius: theme.panelRadius,
        },
      ]}
    >
      <Text style={[styles.summaryLabel, { color: theme.textMuted }]}>{label}</Text>
      {lines.map((line) => (
        <Text key={line} style={[styles.summaryLine, { color: theme.text }]} numberOfLines={2}>
          {line}
        </Text>
      ))}
    </View>
  );
}

function ActionButton({ label, onPress }: { label: string; onPress: () => void }) {
  const theme = useSystemTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.actionButton,
        {
          borderColor: theme.accentSoft,
          backgroundColor: theme.surface,
          borderRadius: theme.panelRadius,
        },
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.actionButtonText, { color: theme.text }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.62}>
        {label}
      </Text>
    </Pressable>
  );
}

function formatUploadedAt(value: CloudRestorePromptProps['uploadedAt']) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

const fonts = {
  displayBold: 'ChakraPetch_700Bold',
  monoRegular: 'JetBrainsMono_400Regular',
  monoBold: 'JetBrainsMono_700Bold',
};

const styles = StyleSheet.create({
  modal: {
    width: '100%',
    maxWidth: 380,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconFrame: {
    width: 44,
    height: 44,
    borderWidth: 1,
    borderColor: 'rgba(107, 219, 255, 0.56)',
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#38BDF8',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.28,
    shadowRadius: 14,
  },
  headerCopy: {
    flex: 1,
    minWidth: 0,
  },
  kicker: {
    color: '#6BDBFF',
    fontFamily: fonts.monoBold,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  title: {
    marginTop: 3,
    color: '#C8F2FF',
    fontFamily: fonts.displayBold,
    fontSize: 22,
    fontWeight: '900',
    textShadowColor: 'rgba(107, 219, 255, 0.7)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  closeButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(107, 219, 255, 0.34)',
    backgroundColor: 'rgba(2, 6, 23, 0.42)',
  },
  closeButtonText: {
    color: '#6BDBFF',
    fontFamily: fonts.monoBold,
    fontSize: 16,
    fontWeight: '900',
    lineHeight: 18,
  },
  backupMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingBottom: 9,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(107, 219, 255, 0.14)',
  },
  metaLabel: {
    color: 'rgba(186, 230, 253, 0.54)',
    fontFamily: fonts.monoBold,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  metaValue: {
    flex: 1,
    color: '#DBF3FF',
    fontFamily: fonts.monoBold,
    fontSize: 10,
    fontWeight: '900',
    textAlign: 'right',
  },
  summaryGrid: {
    marginTop: 10,
    gap: 8,
  },
  summaryBlock: {
    borderWidth: 1,
    borderColor: 'rgba(107, 219, 255, 0.18)',
    backgroundColor: 'rgba(2, 6, 23, 0.32)',
    paddingHorizontal: 10,
    paddingVertical: 9,
    gap: 4,
  },
  summaryBlockAccent: {
    borderColor: 'rgba(91, 255, 160, 0.32)',
    backgroundColor: 'rgba(34, 197, 94, 0.08)',
  },
  summaryLabel: {
    color: 'rgba(186, 230, 253, 0.58)',
    fontFamily: fonts.monoBold,
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1.1,
  },
  summaryLine: {
    color: '#DBF3FF',
    fontFamily: fonts.monoRegular,
    fontSize: 11,
    lineHeight: 16,
  },
  actions: {
    gap: 8,
  },
  secondaryActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    flex: 1,
    minHeight: 44,
    borderWidth: 1,
    borderColor: 'rgba(125, 211, 252, 0.44)',
    backgroundColor: 'rgba(14, 165, 233, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  actionButtonText: {
    color: '#C8F2FF',
    fontFamily: fonts.displayBold,
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  pressed: {
    opacity: 0.72,
  },
});
