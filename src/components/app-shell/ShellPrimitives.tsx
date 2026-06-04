import type { ReactNode } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';

import { styles } from '../../appStyles';
import { usePanelIn } from '../system';
import { useSystemTheme } from './SystemThemeProvider';

export function Overlay({
  children,
  onClose,
  dimColor = 'rgba(0, 10, 25, 0.88)',
}: {
  children: ReactNode;
  onClose: () => void;
  dimColor?: string;
}) {
  const theme = useSystemTheme();

  return (
    <View style={styles.overlay} pointerEvents="box-none">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close modal"
        onPress={onClose}
        style={[styles.overlayBackdrop, { backgroundColor: dimColor }]}
      />
      <View style={styles.overlayContent} pointerEvents="box-none">
        {children}
      </View>
    </View>
  );
}

export function Panel({
  children,
  tone = 'pending',
  compact,
  animate = true,
}: {
  children: ReactNode;
  tone?: 'pending' | 'complete' | 'failed';
  compact?: boolean;
  animate?: boolean;
}) {
  const theme = useSystemTheme();
  const toneStyle = {
    pending: styles.panelPending,
    complete: styles.panelComplete,
    failed: styles.panelFailed,
  }[tone];

  const animatedStyle = usePanelIn();

  return (
    <Animated.View
      style={[
        styles.panel,
        compact && styles.panelCompact,
        toneStyle,
        {
          backgroundColor: theme.panel,
          borderColor: tone === 'pending' ? theme.accentGlow : undefined,
          borderRadius: theme.panelRadius,
          borderLeftWidth: theme.frame === 'clash' ? 3 : 1,
          borderTopWidth: theme.frame === 'decree' ? 2 : 1,
          shadowColor: theme.shadow,
          padding: compact ? Math.max(10, 12 + theme.panelInset) : 16 + theme.panelInset,
        },
        animate && animatedStyle,
      ]}
    >
      <CornerBrackets />
      {children}
    </Animated.View>
  );
}

function CornerBrackets() {
  const theme = useSystemTheme();

  return (
    <View pointerEvents="none" style={styles.cornerLayer}>
      <View style={[styles.cornerMark, styles.cornerTopLeft, { borderColor: theme.text }]} />
      <View style={[styles.cornerMark, styles.cornerTopRight, { borderColor: theme.text }]} />
      <View style={[styles.cornerMark, styles.cornerBottomLeft, { borderColor: theme.text }]} />
      <View style={[styles.cornerMark, styles.cornerBottomRight, { borderColor: theme.text }]} />
      {theme.frame === 'decree' ? <View style={[styles.themePanelCrest, { backgroundColor: theme.accent }]} /> : null}
      {theme.frame === 'clash' ? <View style={[styles.themePanelSlash, { backgroundColor: theme.accentGlow }]} /> : null}
    </View>
  );
}

export function SystemButton({
  label,
  onPress,
  disabled,
  compact,
  flush,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  compact?: boolean;
  flush?: boolean;
}) {
  const theme = useSystemTheme();

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label.toUpperCase()}
      style={({ pressed }) => [
        styles.primaryButton,
        compact && styles.compactButton,
        flush && styles.flushButton,
        disabled && styles.disabledButton,
        {
          borderColor: theme.textMuted,
          backgroundColor: theme.accent,
          borderRadius: theme.frame === 'guide' ? 8 : theme.panelRadius,
        },
        pressed && !disabled && styles.buttonPressed,
      ]}
    >
      <Text
        style={[styles.primaryButtonText, { color: theme.accentText }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.68}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function DangerButton({
  label,
  onPress,
  disabled,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const theme = useSystemTheme();

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label.toUpperCase()}
      style={({ pressed }) => [
        styles.dangerButton,
        disabled && styles.disabledButton,
        {
          borderColor: theme.danger,
          backgroundColor: `${theme.danger}33`,
        },
        pressed && !disabled && styles.buttonPressed,
      ]}
    >
      <Text
        style={[styles.dangerButtonText, { color: theme.danger }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.68}
      >
        {label}
      </Text>
    </Pressable>
  );
}
