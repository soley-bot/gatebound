import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { systemAssetColors } from './colors';

export type MomentBackdropTone = 'system' | 'boss' | 'reward' | 'proof' | 'danger';

type MomentBackdropProps = {
  tone?: MomentBackdropTone;
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
};

const toneColors: Record<MomentBackdropTone, keyof typeof systemAssetColors> = {
  system: 'cyan',
  boss: 'pink',
  reward: 'amber',
  proof: 'green',
  danger: 'danger',
};

export function MomentBackdrop({ tone = 'system', children, style }: MomentBackdropProps) {
  const colors = systemAssetColors[toneColors[tone]];

  return (
    <View
      style={[
        styles.frame,
        {
          borderColor: colors.glow,
          backgroundColor: colors.dim,
          shadowColor: colors.glow,
        },
        style,
      ]}
    >
      <View pointerEvents="none" style={styles.gridLayer}>
        {Array.from({ length: 7 }).map((_, index) => (
          <View
            key={`v-${index}`}
            style={[styles.gridLine, styles.gridLineVertical, { left: `${(index + 1) * 12.5}%` }]}
          />
        ))}
        {Array.from({ length: 5 }).map((_, index) => (
          <View
            key={`h-${index}`}
            style={[styles.gridLine, styles.gridLineHorizontal, { top: `${(index + 1) * 16.6}%` }]}
          />
        ))}
      </View>
      <View pointerEvents="none" style={styles.scanLayer}>
        {Array.from({ length: 6 }).map((_, index) => (
          <View key={index} style={[styles.scanLine, { backgroundColor: colors.strong }]} />
        ))}
      </View>
      <View pointerEvents="none" style={[styles.corner, styles.cornerTopLeft, { borderColor: colors.strong }]} />
      <View pointerEvents="none" style={[styles.corner, styles.cornerTopRight, { borderColor: colors.strong }]} />
      <View pointerEvents="none" style={[styles.corner, styles.cornerBottomLeft, { borderColor: colors.strong }]} />
      <View pointerEvents="none" style={[styles.corner, styles.cornerBottomRight, { borderColor: colors.strong }]} />
      <View style={styles.content}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    borderRadius: 8,
    borderWidth: 1,
    overflow: 'hidden',
    padding: 14,
    shadowOpacity: 0.2,
    shadowRadius: 14,
  },
  gridLayer: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.16,
  },
  gridLine: {
    backgroundColor: '#C8F2FF',
    position: 'absolute',
  },
  gridLineVertical: {
    bottom: 0,
    top: 0,
    width: 1,
  },
  gridLineHorizontal: {
    height: 1,
    left: 0,
    right: 0,
  },
  scanLayer: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'space-evenly',
    opacity: 0.18,
  },
  scanLine: {
    height: 1,
    width: '100%',
  },
  corner: {
    height: 14,
    position: 'absolute',
    width: 14,
  },
  cornerTopLeft: {
    borderLeftWidth: 1,
    borderTopWidth: 1,
    left: 6,
    top: 6,
  },
  cornerTopRight: {
    borderRightWidth: 1,
    borderTopWidth: 1,
    right: 6,
    top: 6,
  },
  cornerBottomLeft: {
    borderBottomWidth: 1,
    borderLeftWidth: 1,
    bottom: 6,
    left: 6,
  },
  cornerBottomRight: {
    borderBottomWidth: 1,
    borderRightWidth: 1,
    bottom: 6,
    right: 6,
  },
  content: {
    zIndex: 1,
  },
});
