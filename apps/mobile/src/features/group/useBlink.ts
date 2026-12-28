import { useEffect, useState } from 'react';

const BLINK_MS = 120;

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
