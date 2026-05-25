import { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { fonts, systemAssetColors } from './colors';

export type SystemSigilVariant = 'focus' | 'body' | 'social' | 'class' | 'neutral';

type SystemSigilProps = {
  variant?: SystemSigilVariant;
  size?: number;
  active?: boolean;
  label?: string;
  style?: StyleProp<ViewStyle>;
};

const variantColors: Record<SystemSigilVariant, keyof typeof systemAssetColors> = {
  focus: 'cyan',
  body: 'pink',
  social: 'green',
  class: 'violet',
  neutral: 'neutral',
};

export function SystemSigil({
  variant = 'neutral',
  size = 56,
  active = false,
  label,
  style,
}: SystemSigilProps) {
  const pulse = useRef(new Animated.Value(0)).current;
  const colors = systemAssetColors[variantColors[variant]];
  const outerSize = Math.max(size, 24);
  const coreSize = outerSize * 0.56;
  const spokeSize = Math.max(outerSize * 0.12, 4);

  useEffect(() => {
    if (!active) {
      pulse.setValue(0);
      return undefined;
    }

    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 1200,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 1200,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );

    animation.start();
    return () => animation.stop();
  }, [active, pulse]);

  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] });
  const opacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.66, 1] });

  return (
    <View style={[styles.wrapper, style]}>
      <Animated.View
        style={[
          styles.sigil,
          {
            width: outerSize,
            height: outerSize,
            borderColor: colors.glow,
            backgroundColor: colors.dim,
            shadowColor: colors.glow,
          },
          active && { opacity, transform: [{ scale }, { rotate: '45deg' }] },
          !active && { transform: [{ rotate: '45deg' }] },
        ]}
      >
        <View
          style={[
            styles.corner,
            styles.cornerTop,
            { width: spokeSize, height: spokeSize, borderColor: colors.strong },
          ]}
        />
        <View
          style={[
            styles.corner,
            styles.cornerBottom,
            { width: spokeSize, height: spokeSize, borderColor: colors.strong },
          ]}
        />
        <View
          style={[
            styles.core,
            {
              width: coreSize,
              height: coreSize,
              borderColor: colors.glow,
              backgroundColor: colors.soft,
            },
          ]}
        >
          <View
            style={[
              styles.innerCore,
              {
                width: coreSize * 0.46,
                height: coreSize * 0.46,
                borderColor: colors.text,
                backgroundColor: colors.strong,
              },
            ]}
          />
        </View>
      </Animated.View>
      {label ? <Text style={[styles.label, { color: colors.text }]}>{label}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  sigil: {
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: 'center',
    overflow: 'visible',
    shadowOpacity: 0.35,
    shadowRadius: 12,
  },
  core: {
    alignItems: 'center',
    borderRadius: 6,
    borderWidth: 1,
    justifyContent: 'center',
  },
  innerCore: {
    borderRadius: 3,
    borderWidth: 1,
    opacity: 0.92,
  },
  corner: {
    borderLeftWidth: 1,
    borderTopWidth: 1,
    position: 'absolute',
  },
  cornerTop: {
    left: 6,
    top: 6,
  },
  cornerBottom: {
    bottom: 6,
    right: 6,
    transform: [{ rotate: '180deg' }],
  },
  label: {
    fontFamily: fonts.monoBold,
    fontSize: 10,
    letterSpacing: 0,
    textTransform: 'uppercase',
  },
});
