import type { CategoryId } from '@aha/api';

import { CATEGORIES, groupDigits, pesos } from '../../components';

/** `spoken` is the same for VoiceOver, with "pesos" and the month in full. */
type Words = { text: string; spoken: string };

/** "Malls, then Cafes, up to ₱500 each". A price of 0 is "free only", and null is any price. */
export function stopsWords(stops: CategoryId[], budgetPesos: number | null): Words {
  const names = stops.map((stop) => (stop === 'games' && stops.length > 1 ? 'Games' : CATEGORIES[stop].label)).join(', then ');
  if (budgetPesos === null) return { text: names, spoken: names };
  if (budgetPesos === 0) return { text: `${names}, free only`, spoken: `${names}, free only` };
  return { text: `${names}, up to ${pesos(budgetPesos)} each`, spoken: `${names}, up to ${groupDigits(budgetPesos)} pesos each` };
}

const SOON_DAYS = 3;
const DAY_MS = 24 * 60 * 60 * 1000;
/** The Philippines is always 8 hours ahead of UTC, so this needs no time zone data from the phone. */
const MANILA_AHEAD_MS = 8 * 60 * 60 * 1000;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** When a plan goes, in days on the calendar in Manila. After that moment it says "Deleted", until the list loads again. */
export function deletionWords(deletesAt: string, now: number): Words & { isSoon: boolean } {
  // Without the database's 6 digits of a second, because only 3 are standard.
  const end = Date.parse(deletesAt.replace(/\.\d+/, ''));
  const daysLeft = manilaDay(end) - manilaDay(now);
  const isSoon = daysLeft <= SOON_DAYS;

  const date = new Date(end + MANILA_AHEAD_MS);
  const month = MONTHS[date.getUTCMonth()] ?? '';
  const words = (monthName: string) => {
    const day = `on ${monthName} ${date.getUTCDate()}`;
    if (end <= now) return `Deleted ${day}`;
    return `Will be deleted ${isSoon ? `${daysAway(daysLeft)}, ` : ''}${day}`;
  };
  return { text: words(month.slice(0, 3)), spoken: words(month), isSoon };
}

const manilaDay = (time: number) => Math.floor((time + MANILA_AHEAD_MS) / DAY_MS);

function daysAway(days: number): string {
  if (days === 0) return 'today';
  return days === 1 ? 'tomorrow' : `in ${days} days`;
}
