import { Animated } from 'react-native';

const BOUNCE = { stiffness: 180, damping: 9, mass: 1 };
/** The speed that moves a value about 1 away with `BOUNCE`. */
const KICK_SPEED = 21;

/** Pushes a value away from 0, from wherever it is now, and lets it bounce back. */
export function kick(value: Animated.Value, strength: number, delay = 0) {
  // Without this, React Native keeps the speed of the last spring and ignores the new push.
  value.stopAnimation();
  Animated.spring(value, { toValue: 0, velocity: strength * KICK_SPEED, delay, ...BOUNCE, useNativeDriver: true }).start();
}

/** A kicked value as hops. Going below the ground becomes the next, smaller hop. */
export const hopsOf = (lift: Animated.Value, height: number) =>
  lift.interpolate({ inputRange: [-1, 0, 1], outputRange: [-height, 0, -height] });
