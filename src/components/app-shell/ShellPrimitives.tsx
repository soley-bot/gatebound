import type { ReactNode } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';

import { styles } from '../../appStyles';
import { usePanelIn } from '../system';

export function Overlay({
  children,
  onClose,
  dimColor = 'rgba(0, 10, 25, 0.88)',
}: {
  children: ReactNode;
  onClose: () => void;
  dimColor?: string;
}) {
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
}: {
  children: ReactNode;
  tone?: 'pending' | 'complete' | 'failed';
  compact?: boolean;
}) {
  const toneStyle = {
    pending: styles.panelPending,
    complete: styles.panelComplete,
    failed: styles.panelFailed,
  }[tone];

  const animatedStyle = usePanelIn();

  return (
    <Animated.View style={[styles.panel, compact && styles.panelCompact, toneStyle, animatedStyle]}>
      <CornerBrackets />
      {children}
    </Animated.View>
  );
}

function CornerBrackets() {
  return (
    <View pointerEvents="none" style={styles.cornerLayer}>
      <View style={[styles.cornerMark, styles.cornerTopLeft]} />
      <View style={[styles.cornerMark, styles.cornerTopRight]} />
      <View style={[styles.cornerMark, styles.cornerBottomLeft]} />
      <View style={[styles.cornerMark, styles.cornerBottomRight]} />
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
        pressed && !disabled && styles.buttonPressed,
      ]}
    >
      <Text
        style={styles.primaryButtonText}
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
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label.toUpperCase()}
      style={({ pressed }) => [
        styles.dangerButton,
        disabled && styles.disabledButton,
        pressed && !disabled && styles.buttonPressed,
      ]}
    >
      <Text
        style={styles.dangerButtonText}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.68}
      >
        {label}
      </Text>
    </Pressable>
  );
}
