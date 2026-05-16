import { useEffect, useRef } from 'react';
import { Animated, Easing, View } from 'react-native';

import { styles } from '../../appStyles';

const particleSeeds = [
  { left: '7%', size: 2, delay: 0, duration: 6800, dx: 18, opacity: 0.6 },
  { left: '14%', size: 1, delay: 900, duration: 8200, dx: -12, opacity: 0.45 },
  { left: '21%', size: 2, delay: 1700, duration: 7400, dx: 24, opacity: 0.55 },
  { left: '28%', size: 1, delay: 400, duration: 9000, dx: -20, opacity: 0.42 },
  { left: '35%', size: 3, delay: 2200, duration: 7600, dx: 16, opacity: 0.5 },
  { left: '43%', size: 1, delay: 1200, duration: 8600, dx: -18, opacity: 0.48 },
  { left: '51%', size: 2, delay: 2800, duration: 7200, dx: 14, opacity: 0.6 },
  { left: '59%', size: 1, delay: 600, duration: 9400, dx: -24, opacity: 0.38 },
  { left: '66%', size: 2, delay: 2000, duration: 7900, dx: 20, opacity: 0.54 },
  { left: '74%', size: 1, delay: 1400, duration: 8800, dx: -16, opacity: 0.46 },
  { left: '83%', size: 2, delay: 3200, duration: 7000, dx: 22, opacity: 0.52 },
  { left: '91%', size: 1, delay: 500, duration: 9100, dx: -14, opacity: 0.4 },
];

function Particle({ seed }: { seed: (typeof particleSeeds)[number] }) {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.delay(seed.delay),
        Animated.timing(progress, {
          toValue: 1,
          duration: seed.duration,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
      ]),
      { resetBeforeIteration: true },
    );

    animation.start();
    return () => animation.stop();
  }, [progress, seed.delay, seed.duration]);

  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -920],
  });
  const translateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, seed.dx],
  });
  const opacity = progress.interpolate({
    inputRange: [0, 0.1, 0.9, 1],
    outputRange: [0, seed.opacity, seed.opacity * 0.75, 0],
  });

  return (
    <Animated.View
      style={[
        styles.particle,
        {
          left: seed.left as `${number}%`,
          width: seed.size,
          height: seed.size * 5,
          opacity,
          transform: [{ translateY }, { translateX }],
        },
      ]}
    />
  );
}

export function SystemBackground() {
  return (
    <View pointerEvents="none" style={styles.backgroundLayers}>
      <View style={styles.halo} />
      <View style={styles.particleLayer}>
        {particleSeeds.map((seed) => (
          <Particle key={`${seed.left}-${seed.duration}`} seed={seed} />
        ))}
      </View>
      <View style={styles.gridLayer}>
        {Array.from({ length: 18 }).map((_, index) => (
          <View key={`v-${index}`} style={[styles.gridLineVertical, { left: `${index * 6}%` }]} />
        ))}
        {Array.from({ length: 28 }).map((_, index) => (
          <View key={`h-${index}`} style={[styles.gridLineHorizontal, { top: `${index * 4}%` }]} />
        ))}
      </View>
      <View style={styles.scanlineLayer}>
        {Array.from({ length: 80 }).map((_, index) => (
          <View key={index} style={[styles.scanline, { top: index * 6 }]} />
        ))}
      </View>
    </View>
  );
}
