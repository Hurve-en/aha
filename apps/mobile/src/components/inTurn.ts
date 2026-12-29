import type { EasingFunction } from 'react-native';

/**
 * A `duration` and an `easing` that first stand still for `wait`. Faces or cards that start together with it follow each
 * other exactly. `delay` can't promise that: it waits in JavaScript, which is late while a screen is being drawn.
 */
export function inTurn(wait: number, duration: number, easing: EasingFunction) {
  const total = wait + duration;
  return {
    duration: total,
    easing: (time: number) => (time * total <= wait ? 0 : easing((time * total - wait) / duration)),
  };
}
