import { useEffect, useRef } from 'react';
import { Animated, Easing, Text } from 'react-native';

import { styles } from '../../appStyles';

export function FloatNotice({ text }: { text: string }) {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(progress, {
      toValue: 1,
      duration: 1400,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [progress]);

  const opacity = progress.interpolate({
    inputRange: [0, 0.2, 0.8, 1],
    outputRange: [0, 1, 1, 0],
  });
  const translateY = progress.interpolate({
    inputRange: [0, 0.2, 0.8, 1],
    outputRange: [8, 0, 0, -20],
  });

  return (
    <Animated.View pointerEvents="none" style={[styles.floatNotice, { opacity, transform: [{ translateY }] }]}>
      <Text style={styles.floatNoticeText}>{text}</Text>
    </Animated.View>
  );
}
