import { useEffect } from 'react';
import { Animated, Easing, useAnimatedValue } from 'react-native';

import { Face, type FaceProps } from '../../components';
import { motion } from '../../theme';
import { useBlink } from './useBlink';

const HOP_HEIGHT = 10;

/** The face of a friend who was just added. It hops and blinks once, or fades in with Reduce Motion. */
export function NewFace({ isReduced, ...face }: FaceProps & { isReduced: boolean }) {
  const arrival = useAnimatedValue(0);
  const isBlinking = useBlink(motion.hop, isReduced);

  useEffect(() => {
    const animation = Animated.timing(arrival, {
      toValue: 1,
      duration: isReduced ? motion.fade : motion.hop,
      easing: isReduced ? Easing.bezier(...motion.easeOut) : Easing.linear,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [arrival, isReduced]);

  const hop = arrival.interpolate({
    inputRange: [0, 0.25, 0.5, 0.75, 1],
    outputRange: [0, -HOP_HEIGHT * 0.75, -HOP_HEIGHT, -HOP_HEIGHT * 0.75, 0],
  });
  return (
    <Animated.View testID="new-face" style={isReduced ? { opacity: arrival } : { transform: [{ translateY: hop }] }}>
      <Face {...face} mood={isBlinking ? 'blink' : undefined} />
    </Animated.View>
  );
}
