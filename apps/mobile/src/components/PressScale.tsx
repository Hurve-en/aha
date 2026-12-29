import { useState, type ComponentRef, type Ref } from 'react';
import { Animated, Easing, Pressable, useAnimatedValue, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { motion } from '../theme';
import { useReduceMotion } from './useReduceMotion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const PRESSED_OPACITY = 0.6;

export type PressScaleProps = Omit<PressableProps, 'style' | 'onPressIn' | 'onPressOut'> & {
  ref?: Ref<ComponentRef<typeof Pressable>>;
  style?: StyleProp<ViewStyle>;
  /** Added while a finger is down. */
  pressedStyle?: StyleProp<ViewStyle>;
  /** Fades instead of shrinking, as a link does. */
  fades?: boolean;
};

/** Anything that can be tapped. It shrinks a little while pressed, or fades when Reduce Motion is on. */
export function PressScale({ style, pressedStyle, fades = false, ...props }: PressScaleProps) {
  const isReduced = useReduceMotion();
  const [isPressed, setIsPressed] = useState(false);
  const press = useAnimatedValue(0);
  const isFading = fades || isReduced;

  const change = (pressed: boolean) => {
    setIsPressed(pressed);
    Animated.timing(press, {
      toValue: pressed ? 1 : 0,
      duration: isFading ? motion.fade : motion.press,
      easing: Easing.bezier(...motion.easeOut),
      useNativeDriver: true,
    }).start();
  };
  const between = (rest: number, pressed: number) => press.interpolate({ inputRange: [0, 1], outputRange: [rest, pressed] });

  return (
    <AnimatedPressable
      {...props}
      onPressIn={() => change(true)}
      onPressOut={() => change(false)}
      style={[
        style,
        isPressed && pressedStyle,
        isFading ? { opacity: between(1, PRESSED_OPACITY) } : { transform: [{ scale: between(1, motion.pressScale) }] },
      ]}
    />
  );
}
