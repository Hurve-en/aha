/** The Philippines have no daylight saving time, so this never changes. */
const MANILA_OFFSET_MS = 8 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
export const MANILA = 'Asia/Manila';
const MOST_DAYS_AHEAD = 90;

/** What is picked, as the clock in the Philippines shows it: "2027-01-09" and "15:00". Null is not picked yet. */
export type Picked = { day: string | null; time: string | null };

const manilaClock = (at: number) => new Date(at + MANILA_OFFSET_MS).toISOString();
export const manilaDay = (at: number) => manilaClock(at).slice(0, 10);
export const manilaTime = (at: number) => manilaClock(at).slice(11, 16);

export const pickedOf = (startsAt: string | null): Picked => {
  if (!startsAt) return { day: null, time: null };
  const at = Date.parse(startsAt);
  return { day: manilaDay(at), time: manilaTime(at) };
};

export const inManila = (day: string, time: string) => new Date(`${day}T${time}:00+08:00`);

export const lastDay = (now: number) => manilaDay(now + MOST_DAYS_AHEAD * DAY_MS);

/** The next full hour, so the wheel starts near a useful time. */
export const nextHour = (now: number) => `${manilaTime(now + DAY_MS / 24).slice(0, 2)}:00`;

/** Why the link can't be sent yet, or null. */
export function startProblem({ day, time }: Picked, now: number): string | null {
  if (!day || !time) return 'Pick a date and a time';
  const at = inManila(day, time).getTime();
  if (at <= now) return 'This time has passed. Pick a later one.';
  return at > now + MOST_DAYS_AHEAD * DAY_MS ? `Pick a time in the next ${MOST_DAYS_AHEAD} days.` : null;
}

/** "Sat, Jan 9" */
export const dayWords = (at: Date) =>
  at.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: MANILA });
/** "3:00 PM" */
export const timeWords = (at: Date) => at.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: MANILA });

/** The link works for 24 hours after the start. */
export const isExpired = (startsAt: string, now: number) => now >= Date.parse(startsAt) + DAY_MS;
