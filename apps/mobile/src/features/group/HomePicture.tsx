import { useCallback, useEffect, useState } from 'react';
import { Animated, View } from 'react-native';

import { kick, useReduceMotion } from '../../components';
import { Mascot, type Reaction } from './Mascot';
import { useTurnsToBlink } from './useBlink';
import { useIsShown } from './useIsShown';

type Standing = { left: number; size: number; bottom: number; reaction: Reaction };

const DRAWN_FOR_WIDTH = 390;

/** Where each face stands, from the left and above the white sheet. Two run off the sides on purpose. */
const SEVEN_FACES: Standing[] = [
  { left: -26, size: 150, bottom: 136, reaction: { mood: 'joy', turns: true, lift: 0.4 } }, // turns around
  { left: 102, size: 128, bottom: 110, reaction: { mood: 'joy', tilt: 1.4 } }, // wobbles
  { left: 206, size: 162, bottom: 120, reaction: { mood: 'wink', tilt: -0.6 } }, // winks
  { left: 326, size: 126, bottom: 90, reaction: { mood: 'joy', lift: 1.3, stretch: 1 } }, // jumps
  { left: 24, size: 118, bottom: 12, reaction: { mood: 'joy', lift: 0.7, tilt: 0.9 } }, // hops to the side
  { left: 262, size: 104, bottom: 8, reaction: { mood: 'joy', stretch: 1.8 } }, // stretches
  { left: 146, size: 112, bottom: -6, reaction: { mood: 'wink', stretch: -1.6, lift: 0.6 } }, // ducks, then hops
];
const SEVEN_FACES_HEIGHT = 330;

/** One row for a small screen, with their feet behind the sheet. */
const FOUR_FACES = SEVEN_FACES.slice(0, 4).map((face, index) => ({ ...face, left: -14 + index * 102, size: 112, bottom: -34 }));
const FOUR_FACES_HEIGHT = 78;

/** Faces this close to a touched one, from middle to middle, lean away. */
const NEIGHBOUR_DISTANCE = 150;
const LEAN = 0.35;

const withTilts = (faces: Standing[]) =>
  faces.map((face) => ({ ...face, middle: face.left + face.size / 2, tilt: new Animated.Value(0) }));

/** True once the first frame is on the screen: the first callback comes just before it, and the second just after. */
function useIsDrawn(): boolean {
  const [isDrawn, setIsDrawn] = useState(false);

  useEffect(() => {
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => setIsDrawn(true));
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  return isDrawn;
}

/** The group standing on Home's white sheet. They pop up, breathe, blink in turns and react to a finger. */
export function HomePicture({ width, isCompact }: { width: number; isCompact: boolean }) {
  const isReduced = useReduceMotion();
  const isDrawn = useIsDrawn();
  const isIdling = useIsShown() && !isReduced;
  const [{ four, seven }] = useState(() => ({ four: withTilts(FOUR_FACES), seven: withTilts(SEVEN_FACES) }));
  const faces = isCompact ? four : seven;
  const blinking = useTurnsToBlink(faces.length, isIdling);

  const leanAwayFrom = useCallback(
    (touched: number) => {
      for (const { middle, tilt } of faces) {
        const distance = middle - touched;
        if (distance !== 0 && Math.abs(distance) < NEIGHBOUR_DISTANCE) kick(tilt, Math.sign(distance) * LEAN);
      }
    },
    [faces],
  );

  // The row keeps its size and stays in the middle.
  const scale = isCompact ? 1 : width / DRAWN_FOR_WIDTH;
  const start = (width - DRAWN_FOR_WIDTH * scale) / 2;
  return (
    <View
      style={{ height: (isCompact ? FOUR_FACES_HEIGHT : SEVEN_FACES_HEIGHT) * scale }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {faces.map(({ left, size, bottom, middle, reaction, tilt }, index) => (
        <Mascot
          key={index}
          index={index}
          left={start + left * scale}
          bottom={bottom * scale}
          size={size * scale}
          middle={middle}
          reaction={reaction}
          tilt={tilt}
          isBlinking={blinking === index}
          isDrawn={isDrawn}
          isIdling={isIdling}
          isReduced={isReduced}
          onLean={leanAwayFrom}
        />
      ))}
    </View>
  );
}
