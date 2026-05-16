import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Text,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

export function usePanelIn(delay = 0, duration = 380) {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration,
      delay,
      easing: Easing.bezier(0.2, 0.8, 0.2, 1),
      useNativeDriver: true,
    }).start();
  }, [delay, duration, progress]);

  return {
    opacity: progress,
    transform: [
      {
        translateY: progress.interpolate({
          inputRange: [0, 1],
          outputRange: [8, 0],
        }),
      },
      {
        scale: progress.interpolate({
          inputRange: [0, 1],
          outputRange: [0.98, 1],
        }),
      },
    ],
  };
}

export function PanelIn({
  children,
  delay = 0,
  style,
}: {
  children: React.ReactNode;
  delay?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const animatedStyle = usePanelIn(delay);

  return <Animated.View style={[animatedStyle, style]}>{children}</Animated.View>;
}

export function PulseIconFrame({
  children,
  active,
  style,
}: {
  children: React.ReactNode;
  active: boolean;
  style: StyleProp<ViewStyle>;
}) {
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!active) {
      pulse.setValue(0);
      return undefined;
    }

    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 1300,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 1300,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [active, pulse]);

  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] });
  const opacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.72, 1] });

  return (
    <Animated.View style={[style, active && { opacity, transform: [{ scale }] }]}>
      {children}
    </Animated.View>
  );
}

export function FlickerText({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<TextStyle>;
}) {
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.delay(1900),
        Animated.timing(opacity, { toValue: 0.42, duration: 40, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 40, useNativeDriver: true }),
        Animated.delay(120),
        Animated.timing(opacity, { toValue: 0.62, duration: 35, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 35, useNativeDriver: true }),
        Animated.delay(1830),
      ]),
    );

    animation.start();
    return () => animation.stop();
  }, [opacity]);

  return <Animated.Text style={[style, { opacity }]}>{children}</Animated.Text>;
}

export function TypedLine({
  text,
  style,
  speed = 28,
}: {
  text: string;
  style?: StyleProp<TextStyle>;
  speed?: number;
}) {
  const [shown, setShown] = useState('');
  const [cursorOn, setCursorOn] = useState(true);

  useEffect(() => {
    setShown('');
    let index = 0;
    const timer = setInterval(() => {
      index += 1;
      setShown(text.slice(0, index));
      if (index >= text.length) {
        clearInterval(timer);
      }
    }, speed);

    return () => clearInterval(timer);
  }, [speed, text]);

  useEffect(() => {
    const blink = setInterval(() => setCursorOn((value) => !value), 450);
    return () => clearInterval(blink);
  }, []);

  return (
    <Text style={style}>
      {shown}
      <Text style={[style, !cursorOn && { opacity: 0 }]}>|</Text>
    </Text>
  );
}
