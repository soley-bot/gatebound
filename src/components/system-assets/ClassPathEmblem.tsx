import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { fonts, systemAssetColors } from './colors';

type ClassPathEmblemProps = {
  label?: string;
  revealed?: boolean;
  size?: number;
  style?: StyleProp<ViewStyle>;
};

export function ClassPathEmblem({
  label = 'CLASS',
  revealed = false,
  size = 72,
  style,
}: ClassPathEmblemProps) {
  const colors = revealed ? systemAssetColors.violet : systemAssetColors.neutral;
  const emblemSize = Math.max(size, 40);
  const diamondSize = emblemSize * 0.64;
  const text = revealed ? label : '?';

  return (
    <View style={[styles.wrapper, style]}>
      <View
        style={[
          styles.ring,
          {
            width: emblemSize,
            height: emblemSize,
            borderColor: colors.glow,
            backgroundColor: colors.dim,
            shadowColor: colors.glow,
          },
        ]}
      >
        <View
          style={[
            styles.diamond,
            {
              width: diamondSize,
              height: diamondSize,
              borderColor: colors.strong,
              backgroundColor: revealed ? colors.soft : 'rgba(15, 23, 42, 0.62)',
            },
          ]}
        >
          <Text
            numberOfLines={revealed ? 2 : 1}
            adjustsFontSizeToFit
            minimumFontScale={0.48}
            style={[
              styles.value,
              {
                color: revealed ? colors.text : '#94A3B8',
                fontSize: revealed ? emblemSize * 0.12 : emblemSize * 0.34,
                maxWidth: diamondSize * 0.86,
              },
            ]}
          >
            {text}
          </Text>
        </View>
        <View style={[styles.axis, styles.axisVertical, { backgroundColor: colors.strong }]} />
        <View style={[styles.axis, styles.axisHorizontal, { backgroundColor: colors.strong }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: 'center',
    overflow: 'hidden',
    shadowOpacity: 0.24,
    shadowRadius: 14,
  },
  diamond: {
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: 'center',
    transform: [{ rotate: '45deg' }],
    zIndex: 2,
  },
  value: {
    fontFamily: fonts.displayBold,
    letterSpacing: 0,
    textAlign: 'center',
    textTransform: 'uppercase',
    transform: [{ rotate: '-45deg' }],
  },
  axis: {
    opacity: 0.32,
    position: 'absolute',
  },
  axisVertical: {
    height: '100%',
    width: 1,
  },
  axisHorizontal: {
    height: 1,
    width: '100%',
  },
});
