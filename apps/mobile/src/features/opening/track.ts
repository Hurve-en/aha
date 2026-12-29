import { Easing, type Animated, type EasingFunction } from 'react-native';

/** At this many milliseconds the value is this. The easing is for the way there. */
export type Step = readonly [ms: number, value: number, easing?: EasingFunction];

const PARTS = 8;

/** A move of several steps on one shared clock, which goes from 0 to 1 in `total` milliseconds. */
export function track(clock: Animated.Value, total: number, steps: Step[], unit = '') {
  const points: [number, number][] = [];
  steps.forEach(([ms, value, easing = Easing.linear], index) => {
    const [before, from] = steps[index - 1] ?? [ms, value];
    const parts = from === value ? 1 : PARTS;
    for (let part = index === 0 ? parts : 1; part <= parts; part++) {
      points.push([before + ((ms - before) * part) / parts, from + (value - from) * easing(part / parts)]);
    }
  });
  const inputRange = points.map(([ms]) => ms / total);
  // The numbers and the texts are apart, because the types of React Native don't allow a mix.
  if (!unit) return clock.interpolate({ inputRange, outputRange: points.map(([, value]) => value), extrapolate: 'clamp' });
  return clock.interpolate({ inputRange, outputRange: points.map(([, value]) => `${value}${unit}`), extrapolate: 'clamp' });
}
