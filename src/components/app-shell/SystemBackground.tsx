import { useEffect, useRef } from 'react';
import { Animated, Easing, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { styles } from '../../appStyles';

const particleSeeds = [
  { left: '6%', size: 2, delay: 0, duration: 6800, dx: 18, opacity: 0.62 },
  { left: '12%', size: 1, delay: 900, duration: 8200, dx: -12, opacity: 0.45 },
  { left: '19%', size: 2, delay: 1700, duration: 7400, dx: 24, opacity: 0.56 },
  { left: '26%', size: 1, delay: 400, duration: 9000, dx: -20, opacity: 0.42 },
  { left: '34%', size: 3, delay: 2200, duration: 7600, dx: 16, opacity: 0.52 },
  { left: '42%', size: 1, delay: 1200, duration: 8600, dx: -18, opacity: 0.48 },
  { left: '50%', size: 2, delay: 2800, duration: 7200, dx: 14, opacity: 0.64 },
  { left: '58%', size: 1, delay: 600, duration: 9400, dx: -24, opacity: 0.38 },
  { left: '65%', size: 2, delay: 2000, duration: 7900, dx: 20, opacity: 0.55 },
  { left: '73%', size: 1, delay: 1400, duration: 8800, dx: -16, opacity: 0.46 },
  { left: '82%', size: 2, delay: 3200, duration: 7000, dx: 22, opacity: 0.52 },
  { left: '91%', size: 1, delay: 500, duration: 9100, dx: -14, opacity: 0.4 },
  { left: '96%', size: 2, delay: 2600, duration: 8100, dx: -22, opacity: 0.44 },
];

const beamSeeds = [
  { left: '9%', top: '18%', height: 220, delay: 200, duration: 4600, opacity: 0.34 },
  { left: '17%', top: '10%', height: 310, delay: 1200, duration: 5600, opacity: 0.24 },
  { left: '29%', top: '27%', height: 180, delay: 700, duration: 5000, opacity: 0.28 },
  { left: '39%', top: '7%', height: 260, delay: 1900, duration: 6200, opacity: 0.22 },
  { left: '52%', top: '21%', height: 330, delay: 100, duration: 5400, opacity: 0.38 },
  { left: '64%', top: '12%', height: 250, delay: 1500, duration: 4800, opacity: 0.25 },
  { left: '76%', top: '25%', height: 205, delay: 900, duration: 5900, opacity: 0.3 },
  { left: '88%', top: '9%', height: 300, delay: 2100, duration: 5200, opacity: 0.26 },
];

const floorRows = Array.from({ length: 10 });
const floorColumns = Array.from({ length: 15 });
const scanlines = Array.from({ length: 90 });

function usePulse(duration: number, delay = 0) {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(progress, {
          toValue: 1,
          duration,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(progress, {
          toValue: 0,
          duration,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );

    animation.start();
    return () => animation.stop();
  }, [delay, duration, progress]);

  return progress;
}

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

function DataBeam({ seed }: { seed: (typeof beamSeeds)[number] }) {
  const progress = usePulse(seed.duration, seed.delay);
  const opacity = progress.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [seed.opacity * 0.3, seed.opacity, seed.opacity * 0.45],
  });
  const scaleY = progress.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.7, 1.18, 0.86],
  });

  return (
    <Animated.View
      style={[
        styles.dataBeam,
        {
          left: seed.left as `${number}%`,
          top: seed.top as `${number}%`,
          height: seed.height,
          opacity,
          transform: [{ scaleY }],
        },
      ]}
    >
      <View style={styles.dataBeamCore} />
      <View style={styles.dataNode} />
    </Animated.View>
  );
}

function GateSigilPulse() {
  const progress = usePulse(3600);
  const opacity = progress.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.18, 0.38, 0.2],
  });
  const scale = progress.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.96, 1.04, 0.98],
  });

  return (
    <Animated.View style={[styles.gateSigilLayer, { opacity, transform: [{ scale }] }]}>
      <View style={styles.gateSigilDiamondOuter} />
      <View style={styles.gateSigilDiamondMid} />
      <View style={styles.gateSigilDiamondInner} />
      <View style={styles.gateSigilCore} />
    </Animated.View>
  );
}

function GatefieldPlane() {
  return (
    <View style={styles.gatefieldPlane}>
      <View style={styles.gatefieldPlaneGlow} />
      {floorRows.map((_, index) => (
        <View
          key={`floor-row-${index}`}
          style={[
            styles.gatefieldPlaneLine,
            index === 1 || index === 5 ? styles.gatefieldPlaneLineStrong : null,
            {
              bottom: `${index * 10}%`,
              left: `${4 + index * 4}%`,
              right: `${4 + index * 4}%`,
              opacity: Math.max(0.12, 0.64 - index * 0.045),
            },
          ]}
        />
      ))}
      {floorColumns.map((_, index) => {
        const offset = index - 7;
        return (
          <View
            key={`floor-column-${index}`}
            style={[
              styles.gatefieldPerspectiveLine,
              {
                left: `${50 + offset * 7}%`,
                opacity: Math.max(0.08, 0.44 - Math.abs(offset) * 0.035),
                transform: [{ rotate: `${offset * 5}deg` }, { scaleY: 1.25 }],
              },
            ]}
          />
        );
      })}
    </View>
  );
}

function ScanSweep() {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.delay(900),
        Animated.timing(progress, {
          toValue: 1,
          duration: 5200,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
      { resetBeforeIteration: true },
    );

    animation.start();
    return () => animation.stop();
  }, [progress]);

  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [-140, 920],
  });
  const opacity = progress.interpolate({
    inputRange: [0, 0.12, 0.5, 0.9, 1],
    outputRange: [0, 0.35, 0.18, 0.08, 0],
  });

  return <Animated.View style={[styles.scanSweep, { opacity, transform: [{ translateY }] }]} />;
}

type SystemBackgroundProps = {
  intensity?: 'ambient' | 'full';
};

export function SystemBackground({ intensity = 'full' }: SystemBackgroundProps) {
  const isFull = intensity === 'full';

  return (
    <View pointerEvents="none" style={styles.backgroundLayers}>
      <LinearGradient
        colors={['rgba(2, 8, 23, 0.1)', 'rgba(14, 165, 233, 0.18)', 'rgba(2, 6, 23, 0.24)']}
        locations={[0, 0.58, 1]}
        style={styles.voidGlow}
      />
      <View style={styles.halo} />
      <GateSigilPulse />
      {isFull ? (
        <View style={styles.beamLayer}>
          {beamSeeds.map((seed) => (
            <DataBeam key={`${seed.left}-${seed.height}`} seed={seed} />
          ))}
        </View>
      ) : null}
      <View style={styles.gatefieldHorizon}>
        <View style={styles.gatefieldHorizonCore} />
      </View>
      <GatefieldPlane />
      {isFull ? (
        <View style={styles.particleLayer}>
          {particleSeeds.map((seed) => (
            <Particle key={`${seed.left}-${seed.duration}`} seed={seed} />
          ))}
        </View>
      ) : null}
      <View style={styles.gridLayer}>
        {Array.from({ length: 18 }).map((_, index) => (
          <View key={`v-${index}`} style={[styles.gridLineVertical, { left: `${index * 6}%` }]} />
        ))}
        {Array.from({ length: 28 }).map((_, index) => (
          <View key={`h-${index}`} style={[styles.gridLineHorizontal, { top: `${index * 4}%` }]} />
        ))}
      </View>
      {isFull ? <ScanSweep /> : null}
      <View style={styles.scanlineLayer}>
        {scanlines.map((_, index) => (
          <View key={index} style={[styles.scanline, { top: index * 6 }]} />
        ))}
      </View>
      <View style={styles.ambientVignette} />
    </View>
  );
}
