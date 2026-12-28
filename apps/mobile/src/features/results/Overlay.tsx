import { useEffect, useMemo, type ReactNode } from 'react';
import { Animated, PanResponder, StyleSheet, useAnimatedValue } from 'react-native';

import { color, motion, space } from '../../theme';

type OverlayProps = {
  children: ReactNode;
  /** The back swipe, from the left edge. The phone's own would leave the whole screen. */
  onSwipeBack?: () => void;
  /** Another overlay is over this one. */
  isCovered?: boolean;
};

const SWIPE_STARTS = 10;
const SWIPE_CLOSES = 60;

/** Covers the screen instead of replacing it, so what is behind stays where it was. */
export function Overlay({ children, onSwipeBack, isCovered = false }: OverlayProps) {
  const opacity = useAnimatedValue(0);

  useEffect(() => {
    const fade = Animated.timing(opacity, { toValue: 1, duration: motion.fade, useNativeDriver: true });
    fade.start();
    return () => fade.stop();
  }, [opacity]);

  const swipe = useMemo(
    () =>
      onSwipeBack &&
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_event, { moveX, dx, dy }) =>
          moveX - dx < space.xl && dx > SWIPE_STARTS && dx > Math.abs(dy),
        onPanResponderRelease: (_event, { dx }) => {
          if (dx > SWIPE_CLOSES) onSwipeBack();
        },
      }),
    [onSwipeBack],
  );

  return (
    <Animated.View {...swipe?.panHandlers} accessibilityViewIsModal={!isCovered} style={[styles.overlay, { opacity }]}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: color.ground },
});
