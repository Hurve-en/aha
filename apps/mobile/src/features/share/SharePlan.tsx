import type { PlanView, ShareLink } from '@aha/api';

export type SharePlanProps = {
  plan: PlanView;
  /** The link was made, or its start time changed. The plan on the screen takes over these two dates. */
  onShared: (dates: Pick<ShareLink, 'starts_at' | 'deletes_at'>) => void;
  onSeeAnswers: () => void;
  /** "Change people or stops", for a plan without friends or with an expired link. */
  onCopy: () => void;
  /** The backend no longer has this plan. */
  onGone: () => void;
};

/** The card on a saved plan that asks friends, with its start time and link. Empty until its screens are approved. */
export function SharePlan(_props: SharePlanProps) {
  return null;
}
