import type { PlanView } from '@aha/api';
import { useState } from 'react';

import type { ApiFailure, ApiResult } from '../../api';
import type { StripProps } from '../../components';
import { getPlan } from '../../savedPlans';
import { useOneTask } from '../login/useOneTask';
import { changeFailureText, type Words } from './words';

/** What was tapped, so its button gets the spinner and what went wrong is said beside it. */
export type Change = 'seeMore' | 'undo' | 'startAgain' | 'undoFinal' | 'keep' | 'delete' | 'copy' | `finalize ${string}` | `decline ${string}`;

type Options<T> = {
  onDone: (data: T, isOpen: () => boolean) => void;
  /** For a refusal that isn't a failure of the app. Answers whether it dealt with it. */
  onRefused?: (error: ApiFailure) => boolean;
};

/**
 * The plan on the screen, and one change at a time to it. The cards stay until there is an answer. `onReplaced` is for
 * when the backend has another version, so whatever was asked about the old one must close.
 */
export function usePlanChanges(opened: PlanView, firstNotice: StripProps | null, onReplaced: () => void) {
  const [plan, setPlan] = useState(opened);
  /** Goes up when the outings change, so the list starts at the top with nothing opened. */
  const [version, setVersion] = useState(0);
  const [notice, setNotice] = useState(firstNotice);
  const [running, setRunning] = useState<Change | null>(null);
  const [failure, setFailure] = useState<{ change: Change; words: Words } | null>(null);
  const [isGone, setIsGone] = useState(false);
  const { run } = useOneTask();

  function show(changed: PlanView, newNotice: StripProps | null = null) {
    setPlan(changed);
    setNotice(newNotice);
    setVersion((now) => now + 1);
  }

  async function handleFailure(change: Change, error: ApiFailure) {
    if (error.kind === 'refused') {
      if (error.code === 'not_found') return setIsGone(true);
      const newest = await getPlan(plan.id);
      if (newest.ok) {
        onReplaced();
        return show(newest.data, {
          text:
            error.code === 'outing_not_suggested'
              ? "That outing isn't available any more. Here are the current ones."
              : 'This plan changed. Here is the newest version.',
        });
      }
    }
    // A copy changes nothing in the backend, so there is no doubt about it.
    setFailure({ change, words: change === 'copy' ? { title: "The copy wasn't made", body: 'Try again.' } : changeFailureText(error) });
  }

  const start = <T>(change: Change, request: () => Promise<ApiResult<T>>, { onDone, onRefused }: Options<T>) =>
    run(async (isOpen) => {
      setRunning(change);
      setFailure(null);
      const result = await request();
      if (result.ok) onDone(result.data, isOpen);
      else if (!onRefused?.(result.error)) await handleFailure(change, result.error);
      setRunning(null);
      return 'stay';
    });

  return { plan, setPlan, version, notice, setNotice, running, failure, setFailure, isGone, show, start };
}
