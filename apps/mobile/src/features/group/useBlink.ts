import { useEffect, useState } from 'react';

export const BLINK_MS = 120;
const SHORTEST_PAUSE_MS = 900;
const LONGEST_PAUSE_MS = 2600;
/** Has no common factor with 4 or 7, so everyone gets a turn and it is never the next face in the row. */
const TURN_STEP = 3;

/** True for a moment, once, `delay` after the face appears. Never with Reduce Motion. */
export function useBlink(delay: number, isReduced: boolean): boolean {
  const [isBlinking, setIsBlinking] = useState(false);

  useEffect(() => {
    if (isReduced) return;
    const close = setTimeout(() => setIsBlinking(true), delay);
    const open = setTimeout(() => setIsBlinking(false), delay + BLINK_MS);
    return () => {
      clearTimeout(close);
      clearTimeout(open);
    };
  }, [delay, isReduced]);

  return isBlinking && !isReduced;
}

/** Which of `count` faces is blinking, if any. They take turns, after pauses that are never the same. */
export function useTurnsToBlink(count: number, isRunning: boolean): number | null {
  const [turn, setTurn] = useState({ face: 0, isBlinking: false });

  useEffect(() => {
    if (!isRunning) return;
    const pause = SHORTEST_PAUSE_MS + Math.random() * (LONGEST_PAUSE_MS - SHORTEST_PAUSE_MS);
    const timer = setTimeout(
      () =>
        setTurn(({ face, isBlinking }) =>
          isBlinking ? { face, isBlinking: false } : { face: (face + TURN_STEP) % count, isBlinking: true },
        ),
      turn.isBlinking ? BLINK_MS : pause,
    );
    return () => clearTimeout(timer);
  }, [count, isRunning, turn]);

  return turn.isBlinking && isRunning ? turn.face : null;
}
