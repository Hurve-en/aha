import { createContext, memo, use, useEffect, useMemo, useState } from 'react';
import { Animated, Easing, PanResponder, StyleSheet, useAnimatedValue } from 'react-native';

import { Face, type FaceMood } from '../../components';
import { motion, radius } from '../../theme';
import { BLINK_MS } from './useBlink';

/** What a face does when it is tapped. A strength of 1 is a full move, and below 0 goes the other way. */
export type Reaction = { mood: FaceMood; lift?: number; tilt?: number; stretch?: number; turns?: true };

/** What a finger did to the face. While it is held, it keeps its mood. */
type Touch = { mood: FaceMood; isHeld: boolean };

type BodyProps = {
  index: number;
  /** Where it stands, from the left and above the white sheet. */
  left: number;
  bottom: number;
  size: number;
  /** Told to `onLean`, so that its neighbours know which way to lean. */
  middle: number;
  reaction: Reaction;
  /** Kept outside, so that a neighbour can make it lean too. */
  tilt: Animated.Value;
  isIdling: boolean;
  isReduced: boolean;
  onLean: (middle: number) => void;
  onTouch: (touch: Touch | null) => void;
};

const ARRIVE = { stiffness: 260, damping: 20, mass: 1 };
const BOUNCE = { stiffness: 180, damping: 9, mass: 1 };
const TURN = { stiffness: 120, damping: 16, mass: 1 };
/** The speed that moves a value about 1 away with `BOUNCE`. */
const KICK_SPEED = 21;

const LIFT_HEIGHT = 30;
const PRESSED_STRETCH = -0.7;
const PULL_LIMIT = 36;
/** A finger that moved less than this tapped. */
const TAP_DISTANCE = 8;
const MOOD_MS = 600;
const BREATH_MS = 2600;
/** Makes every face breathe at its own pace. */
const BREATH_STEP_MS = 230;

/** Pushes a value away from 0, from wherever it is now, and lets it bounce back. */
export function kick(value: Animated.Value, strength: number) {
  // Without this, React Native keeps the speed of the last spring and ignores the new push.
  value.stopAnimation();
  Animated.spring(value, { toValue: 0, velocity: strength * KICK_SPEED, ...BOUNCE, useNativeDriver: true }).start();
}

/** Follows the finger less and less, and never past the limit. */
const pullOf = (distance: number) => (distance * PULL_LIMIT) / (Math.abs(distance) + PULL_LIMIT);

const Mood = createContext<FaceMood | undefined>(undefined);

/** One of the faces on Home. It pops up, breathes, and plays with a finger. With Reduce Motion it stands still and blinks. */
export function Mascot({ isBlinking, ...body }: Omit<BodyProps, 'onTouch'> & { isBlinking: boolean }) {
  const [touch, setTouch] = useState<Touch | null>(null);

  useEffect(() => {
    if (!touch || touch.isHeld) return;
    const calmDown = setTimeout(() => setTouch(null), touch.mood === 'blink' ? BLINK_MS : MOOD_MS);
    return () => clearTimeout(calmDown);
  }, [touch]);

  return (
    <Mood value={touch?.mood ?? (isBlinking ? 'blink' : undefined)}>
      <Body {...body} onTouch={setTouch} />
    </Mood>
  );
}

function FaceInMood({ index, size }: { index: number; size: number }) {
  return <Face index={index} size={size} on="lilac" mood={use(Mood)} />;
}

/** Everything that moves. A new mood doesn't draw it again, because that could put it back for a frame in the middle of a hop. */
const Body = memo(function Body(props: BodyProps) {
  const { index, left, bottom, size, middle, reaction, tilt, isIdling, isReduced, onLean, onTouch } = props;
  const arrival = useAnimatedValue(0);
  const breath = useAnimatedValue(0);
  const lift = useAnimatedValue(0);
  const stretch = useAnimatedValue(0);
  const turn = useAnimatedValue(0);
  const pullX = useAnimatedValue(0);
  const pullY = useAnimatedValue(0);
  const [turnsMade, setTurnsMade] = useState(0);

  useEffect(() => {
    if (isReduced) {
      arrival.setValue(1);
      return;
    }
    const popUp = Animated.spring(arrival, { toValue: 1, delay: index * motion.barStagger, ...ARRIVE, useNativeDriver: true });
    popUp.start();
    return () => popUp.stop();
  }, [arrival, index, isReduced]);

  useEffect(() => {
    if (!isIdling) return;
    const breathing = Animated.loop(
      Animated.timing(breath, {
        toValue: 1,
        duration: BREATH_MS + index * BREATH_STEP_MS,
        // Out and back in one go, so that the phone can repeat it without React Native's help.
        easing: (time) => (1 - Math.cos(2 * Math.PI * time)) / 2,
        useNativeDriver: true,
      }),
    );
    breathing.start();
    return () => {
      breathing.stop();
      breath.setValue(0);
    };
  }, [breath, index, isIdling]);

  // Every tap adds a turn to go, so quick taps spin it faster instead of starting over.
  useEffect(() => {
    if (turnsMade === 0) return;
    Animated.spring(turn, { toValue: turnsMade, ...TURN, useNativeDriver: true }).start();
  }, [turn, turnsMade]);

  const finger = useMemo(() => {
    const letGo = (isTap: boolean) => {
      kick(pullX, 0);
      kick(pullY, 0);
      kick(stretch, isTap ? (reaction.stretch ?? 0) : 0);
      if (!isTap) return;
      if (reaction.lift) kick(lift, reaction.lift);
      if (reaction.tilt) kick(tilt, reaction.tilt);
      if (reaction.turns) setTurnsMade((made) => made + 1);
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      // The page can still be scrolled from a face. The face then lets go.
      onShouldBlockNativeResponder: () => false,
      onPanResponderGrant: () => {
        if (isReduced) return onTouch({ mood: 'blink', isHeld: false });
        onTouch({ mood: reaction.mood, isHeld: true });
        onLean(middle);
        Animated.timing(stretch, {
          toValue: PRESSED_STRETCH,
          duration: motion.press,
          easing: Easing.bezier(...motion.easeOut),
          useNativeDriver: true,
        }).start();
      },
      onPanResponderMove: (_event, { dx, dy }) => {
        if (isReduced) return;
        pullX.setValue(pullOf(dx));
        pullY.setValue(pullOf(dy));
      },
      onPanResponderRelease: (_event, { dx, dy }) => {
        if (isReduced) return;
        onTouch({ mood: reaction.mood, isHeld: false });
        letGo(Math.hypot(dx, dy) < TAP_DISTANCE);
      },
      onPanResponderTerminate: () => {
        if (isReduced) return;
        onTouch(null);
        letGo(false);
      },
    });
  }, [isReduced, lift, middle, onLean, onTouch, pullX, pullY, reaction, stretch, tilt]);

  const between = (value: Animated.Value, from: number, to: number) =>
    value.interpolate({ inputRange: [0, 1], outputRange: [from, to] });
  const degrees = (value: Animated.Value, most: number) =>
    value.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${most}deg`] });
  return (
    <Animated.View
      testID="mascot"
      {...finger.panHandlers}
      style={[
        styles.standing,
        {
          left,
          bottom,
          transform: [
            { translateX: pullX },
            { translateY: pullY },
            { translateY: between(arrival, bottom + size + radius.sheetBig, 0) },
            // Going below the ground becomes the next, smaller hop.
            { translateY: lift.interpolate({ inputRange: [-1, 0, 1], outputRange: [-LIFT_HEIGHT, 0, -LIFT_HEIGHT] }) },
            { rotate: degrees(tilt, 14) },
            { rotate: degrees(breath, index % 2 ? 1.6 : -1.6) },
            { scaleY: between(breath, 1, 1.03) },
            { scaleX: between(stretch, 1, 0.88) },
            { scaleY: between(stretch, 1, 1.16) },
          ],
        },
      ]}
    >
      <Animated.View style={{ transform: [{ rotate: degrees(turn, 360) }] }}>
        <FaceInMood index={index} size={size} />
      </Animated.View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  standing: { position: 'absolute', transformOrigin: 'bottom' },
});
