import type { SharedStop } from '@aha/api';

import type { Failure } from './api.ts';
import type { View } from './friendPage.ts';

/** "Sat, Jan 9, 3:00 PM" in Philippine time, whatever the phone is set to. */
export const startWords = (startsAt: string) =>
  new Date(startsAt)
    .toLocaleString('en-US', {
      timeZone: 'Asia/Manila',
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    })
    .replace('\u202f', ' ');

export function priceWords({ price_pesos: pesos, category }: SharedStop): string {
  if (pesos === null) return 'Price unknown';
  if (pesos === 0) return category === 'mall' ? 'Free to enter' : 'Free';
  return `Up to ₱${pesos.toLocaleString('en-US')}`;
}

export const NOTICES: Record<NonNullable<View['notice']>, string> = {
  name_gone: "That name isn't in this plan anymore.",
  place_gone: "That place isn't in the plan anymore.",
  too_late: "Your last tap wasn't saved. It came after the plan closed.",
};

/** The bar that is always in view. There is no Send button, so it must say that taps save. */
export function barWords({ save, plan, notice }: Pick<View, 'save' | 'plan' | 'notice'>): { text: string; isSaved?: boolean; isFailed?: boolean } {
  if (save.state !== 'failed') {
    if (save.state === 'idle') return { text: 'Each tap saves by itself.' };
    if (save.state === 'saving') return { text: 'Saving' };
    return notice ? { text: NOTICES[notice] } : { text: 'Saved. You can close this page.', isSaved: true };
  }
  if (save.why === 'rate_limited') return { text: 'Too many changes. Wait 5 minutes.', isFailed: true };
  if (save.why !== 'offline') return { text: "We couldn't tell if that saved.", isFailed: true };

  const [only, ...others] = save.unsaved;
  const stops = plan?.outings.flatMap((outing) => outing.stops) ?? [];
  const place = only && 'p_place_id' in only ? stops.find(({ id }) => id === only.p_place_id)?.name : undefined;
  const what = others.length ? `${save.unsaved.length} answers aren't` : `${place ?? 'Your answer'} isn't`;
  return { text: `${what} saved. You're offline.`, isFailed: true };
}

type Message = { title: string; body: string };

export function openFailure(why: Failure | null): Message {
  if (why === 'offline') return { title: "You're offline", body: 'Connect to the internet, then try again.' };
  if (why === 'rate_limited') return { title: 'Too many tries', body: 'Wait 5 minutes, then try again.' };
  return { title: "We couldn't open this plan", body: 'Check your internet, then try again.' };
}

export function deleteFailure(why: Failure): Message {
  if (why === 'offline') return { title: "You're offline", body: 'Nothing was deleted.' };
  if (why === 'rate_limited') return { title: 'Too many tries', body: 'Nothing was deleted. Wait 5 minutes.' };
  return { title: "We couldn't tell if it was deleted", body: 'Try again.' };
}
