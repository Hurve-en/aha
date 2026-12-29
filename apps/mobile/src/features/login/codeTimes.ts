import { useEffect, useState } from 'react';

export const CODE_WAIT_SECONDS = 60;
const CODE_WORKS_MS = 10 * 60_000;

/** The newest code can still be entered. */
export const canStillWork = (sentAt: number, now: number) => now - sentAt < CODE_WORKS_MS;

/** A new code can be asked for at 0. */
export const secondsUntilNewCode = (sentAt: number, now: number) =>
  Math.min(secondsUntil(sentAt + CODE_WAIT_SECONDS * 1000, now), CODE_WAIT_SECONDS);

export const secondsUntil = (time: number, now: number) => Math.max(Math.ceil((time - now) / 1000), 0);

/** The time, renewed every second while `until` is ahead. Read from the clock, so it is right after the app was closed. */
export function useNow(until: number): number {
  const [now, setNow] = useState(() => Date.now());
  const isWaiting = until > now;
  useEffect(() => {
    if (!isWaiting) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [isWaiting]);
  return now;
}
