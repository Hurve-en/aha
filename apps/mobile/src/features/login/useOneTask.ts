import { useEffect, useRef, useState } from 'react';

type Task = (isOpen: () => boolean) => Promise<'stay' | 'leave'>;

/**
 * Runs one task at a time, so a second tap does nothing. After "leave" it stays busy, because the screen is closing.
 * `isOpen` tells the task whether the person already left by themselves, and then it must not move them.
 */
export function useOneTask() {
  const isRunning = useRef(false);
  const isMounted = useRef(true);
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  async function run(task: Task) {
    if (isRunning.current) return;
    isRunning.current = true;
    setIsBusy(true);
    let next: 'stay' | 'leave' = 'stay';
    try {
      next = await task(() => isMounted.current);
    } finally {
      if (next === 'stay') {
        isRunning.current = false;
        setIsBusy(false);
      }
    }
  }

  return { isBusy, run };
}
