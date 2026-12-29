import { useCallback, useState, type ComponentRef } from 'react';
import { Animated, StyleSheet, useAnimatedValue, useWindowDimensions, type Pressable } from 'react-native';

import { useReduceMotion } from '../../components';
import { motion } from '../../theme';

type Card = { x: number; y: number; width: number; height: number; background: string };

const NEARLY_CLOSED = 0.15;

/**
 * A plain box in the colour of a card, which grows from the card to the whole screen and shrinks back. It never takes
 * a tap. Without it, as with Reduce Motion, `growth` is left out and what opens fades in.
 */
export function useGrowingCard() {
  const screen = useWindowDimensions();
  const isReduced = useReduceMotion();
  const growth = useAnimatedValue(0);
  const [card, setCard] = useState<Card | null>(null);

  const grow = (view: ComponentRef<typeof Pressable> | undefined, background: string) => {
    setCard(null);
    if (isReduced) return;
    view?.measureInWindow((x, y, width, height) => {
      setCard({ x, y, width, height, background });
      Animated.spring(growth, { toValue: 1, ...motion.openSpring, useNativeDriver: true }).start();
    });
  };
  const shrink = useCallback(
    () =>
      Animated.spring(growth, { toValue: 0, ...motion.openSpring, useNativeDriver: true }).start(({ finished }) => {
        if (finished) setCard(null);
      }),
    [growth],
  );

  if (!card) return { grow, shrink, growth: undefined, box: null };

  const from = (closed: number, open: number) => growth.interpolate({ inputRange: [0, 1], outputRange: [closed, open] });
  const box = (
    <Animated.View
      testID="growing-card"
      pointerEvents="none"
      style={[
        styles.box,
        {
          backgroundColor: card.background,
          opacity: growth.interpolate({ inputRange: [0, NEARLY_CLOSED], outputRange: [0, 1], extrapolate: 'clamp' }),
          transform: [
            { translateX: from(card.x + (card.width - screen.width) / 2, 0) },
            { translateY: from(card.y + (card.height - screen.height) / 2, 0) },
            { scaleX: from(card.width / screen.width, 1) },
            { scaleY: from(card.height / screen.height, 1) },
          ],
        },
      ]}
    />
  );
  return { grow, shrink, growth, box };
}

const styles = StyleSheet.create({ box: StyleSheet.absoluteFill });
