import { useEffect, type ReactNode } from 'react';
import { Animated, Easing, useAnimatedValue } from 'react-native';

import { inTurn, useReduceMotion } from '../../components';
import { motion } from '../../theme';

const RISE = 16;
const RISE_MS = 240;

/** Rises into its place once, a little after the one before it. With Reduce Motion it only fades in. */
export function Arriving({ position, children }: { position: number; children: ReactNode }) {
  const isReduced = useReduceMotion();
  const arrival = useAnimatedValue(0);

  useEffect(() => {
    const arriving = Animated.timing(arrival, {
      toValue: 1,
      ...inTurn(isReduced ? 0 : position * motion.barStagger, isReduced ? motion.fade : RISE_MS, Easing.bezier(...motion.easeOut)),
      useNativeDriver: true,
    });
    arriving.start();
    return () => arriving.stop();
  }, [arrival, isReduced, position]);

  const rise = arrival.interpolate({ inputRange: [0, 1], outputRange: [RISE, 0] });
  return (
    <Animated.View testID="arriving" style={isReduced ? { opacity: arrival } : { opacity: arrival, transform: [{ translateY: rise }] }}>
      {children}
    </Animated.View>
  );
}
