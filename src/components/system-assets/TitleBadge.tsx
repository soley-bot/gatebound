import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { fonts, systemAssetColors } from './colors';

export type TitleBadgeAccent = 'cyan' | 'amber' | 'green' | 'violet';

type TitleBadgeProps = {
  code: string;
  label?: string;
  accent?: TitleBadgeAccent;
  size?: number;
  locked?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function TitleBadge({
  code,
  label,
  accent = 'cyan',
  size = 58,
  locked = false,
  style,
}: TitleBadgeProps) {
  const colors = locked ? systemAssetColors.neutral : systemAssetColors[accent];
  const badgeSize = Math.max(size, 32);
  const notchSize = badgeSize * 0.24;

  return (
    <View style={[styles.wrapper, style]}>
      <View style={[styles.badge, { width: badgeSize, height: badgeSize }]}>
        <View
          style={[
            styles.badgeDiamond,
            {
              borderColor: colors.glow,
              backgroundColor: locked ? 'rgba(15, 23, 42, 0.72)' : colors.soft,
              shadowColor: colors.glow,
            },
          ]}
        >
          <View
            style={[
              styles.notch,
              styles.notchTop,
              { width: notchSize, height: notchSize, borderColor: colors.strong },
            ]}
          />
          <View
            style={[
              styles.notch,
              styles.notchBottom,
              { width: notchSize, height: notchSize, borderColor: colors.strong },
            ]}
          />
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.56}
            style={[
              styles.code,
              {
                color: locked ? '#94A3B8' : colors.text,
                fontSize: badgeSize * 0.25,
                maxWidth: badgeSize * 0.72,
              },
            ]}
          >
            {locked ? 'LOCK' : code}
          </Text>
        </View>
      </View>
      {label ? (
        <Text numberOfLines={2} style={[styles.label, { color: locked ? '#94A3B8' : colors.text }]}>
          {label}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    gap: 7,
  },
  badge: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeDiamond: {
    alignItems: 'center',
    alignSelf: 'stretch',
    aspectRatio: 1,
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: 'center',
    shadowOpacity: 0.28,
    shadowRadius: 12,
    transform: [{ rotate: '45deg' }],
  },
  notch: {
    borderLeftWidth: 1,
    borderTopWidth: 1,
    position: 'absolute',
  },
  notchTop: {
    left: 7,
    top: 7,
  },
  notchBottom: {
    bottom: 7,
    right: 7,
    transform: [{ rotate: '180deg' }],
  },
  code: {
    fontFamily: fonts.monoBold,
    letterSpacing: 0,
    textAlign: 'center',
    transform: [{ rotate: '-45deg' }],
  },
  label: {
    fontFamily: fonts.monoMedium,
    fontSize: 10,
    letterSpacing: 0,
    lineHeight: 13,
    maxWidth: 120,
    textAlign: 'center',
    textTransform: 'uppercase',
  },
});
