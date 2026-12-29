import type { Outing, PlanView } from '@aha/api';

import type { ApiFailure } from '../../api';

export type Words = { title: string; body: string };

/** "Jan 27", on the calendar in the Philippines. Without the database's 6 digits of a second, because only 3 are standard. */
export const deletionDay = ({ deletes_at }: Pick<PlanView, 'deletes_at'>) =>
  new Date(deletes_at.replace(/\.\d+/, '')).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'Asia/Manila' });

/** "Not changed" only when that is sure: without an answer, the change may have been made. */
export function changeFailureText({ kind }: ApiFailure): Words {
  switch (kind) {
    case 'rate_limited':
      return { title: 'Too many changes', body: 'Wait 5 minutes.' };
    case 'unreachable':
    case 'timeout':
    case 'server':
      return { title: "We couldn't tell if that worked", body: 'Try again.' };
    default:
      return { title: 'Not changed', body: 'Try again.' };
  }
}

export function openFailureText({ kind }: ApiFailure): Words {
  if (kind === 'rate_limited') return { title: 'Too many tries', body: 'Wait 5 minutes, then try again.' };
  return {
    title: kind === 'offline' ? "You're offline" : "We couldn't open this plan",
    body: 'It is still saved. Check your internet, then try again.',
  };
}

/** What "see more" does. */
export function seeMoreWords(outings: Outing[]): { explanation: string; button: string } {
  const [only] = outings;
  if (outings.length === 1) return { explanation: `This declines ${only?.stops[0]?.name}.`, button: 'Not this one, see more' };
  const what = only?.stops.length === 1 ? `all ${outings.length} places` : `the first place of all ${outings.length} outings`;
  return { explanation: `This declines ${what}.`, button: 'None of these, see more' };
}

export const placesDeclined = (count: number) => `${count} ${count === 1 ? 'place' : 'places'} declined`;

export const startAgainQuestion = (count: number) =>
  count === 1 ? 'Bring back the declined place?' : `Bring back all ${count} declined places?`;

/** Names of the final outing's stops that closed: "Coffee Bear", "Parkmall and Coffee Bear". */
export const closedNames = ({ final_outing: final, closed_place_ids: closed }: PlanView): string =>
  (final?.stops ?? [])
    .filter(({ id }) => closed.includes(id))
    .map(({ name }) => name)
    .join(' and ');
