import type { Origin, Outing, Trip } from '@aha/api';

import { groupDigits, pesos } from './components';
import { ORGANIZER_ID, type Traveller } from './plan';

/** `sharesName` means the name alone doesn't say who this is, so show the area too. */
export type Person = {
  name: string;
  origin: Origin;
  /** Their place in the plan, from 0. It picks their face and their trip. */
  position: number;
  isOrganizer: boolean;
  sharesName: boolean;
};

export type PersonTravel = {
  person: Person;
  /** Their own trip. Only its ferry mark is about this person. */
  toFirstStop: Trip;
  /** The travel between stops, the same for everyone. 0 with one stop. */
  betweenMinutes: number;
  totalMinutes: number;
  isLongest: boolean;
};

/** Pairs travellers with the answer's origins. Both are in the order of the plan. */
export function matchPeople(travellers: Traveller[], origins: Origin[]): Person[] {
  return origins.flatMap((origin, index) => {
    const traveller = travellers[index];
    if (!traveller) return [];
    const sharesName = travellers.some(({ id, name }) => id !== traveller.id && sameName(name, traveller.name));
    return { name: traveller.name.trim(), origin, position: index, isOrganizer: traveller.id === ORGANIZER_ID, sharesName };
  });
}

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Everyone's travel, longest first. Matched by position before sorting, so nobody gets another's time. */
export function personTravels(outing: Outing, people: Person[]): PersonTravel[] {
  return people
    .flatMap((person, index) => {
      const trip = outing.trips[index];
      if (!trip) return [];
      const { to_first_stop: toFirstStop, total_minutes: totalMinutes } = trip;
      return {
        person,
        toFirstStop,
        betweenMinutes: totalMinutes - toFirstStop.minutes,
        totalMinutes,
        isLongest: totalMinutes === outing.longest_total_minutes,
      };
    })
    .sort((a, b) => b.totalMinutes - a.totalMinutes);
}

/** "Ben's trip", "Your travel", or who shares the longest: "Ana and Ben", "3 people". Without `thing`: "Ben" or "you". */
export function longestOwner(travels: PersonTravel[], thing?: 'trip' | 'travel'): string {
  const people = travels.filter(({ isLongest }) => isLongest).map(({ person }) => person);
  const [first, second] = people;
  if (first && !second) return owned(first, thing);
  const canNameBoth = first && second && people.length === 2 && !first.sharesName && !second.sharesName;
  return canNameBoth ? `${first.name} and ${second.name}` : `${people.length} people`;
}

function owned({ name, isOrganizer, sharesName, origin }: Person, thing?: string): string {
  if (isOrganizer) return thing ? `Your ${thing}` : 'you';
  return [thing ? `${name}'s ${thing}` : name, sharesName && `from ${origin.name}`].filter(Boolean).join(' ');
}

const ABOUT_THE_SAME_MINUTES = 5;
/** More extra minutes than this is "much farther" for the group, or "much longer" for someone. */
export const MUCH_FARTHER_MINUTES = 15;

/** The design's "Difference label". `extraMinutes` compares longest travel, `extraPerPerson` the average. */
export type Comparison =
  | { kind: 'first' }
  | { kind: 'more_in_total'; extraPerPerson: number }
  | { kind: 'much_farther' | 'longer' | 'about_same'; extraMinutes: number };

export function compareWithFirst(outings: Outing[], index: number): Comparison {
  const first = outings[0];
  const outing = outings[index];
  if (!first || !outing || index === 0) return { kind: 'first' };

  const extraMinutes = outing.longest_total_minutes - first.longest_total_minutes;
  const isMuchLonger = extraMinutes > MUCH_FARTHER_MINUTES;
  const helpsSomeone = outing.trips.some(({ total_minutes }, person) => total_minutes < (first.trips[person]?.total_minutes ?? 0));
  if (outing.moved_down && (helpsSomeone || !isMuchLonger)) {
    const extraInTotal = outing.group_total_minutes - first.group_total_minutes;
    return { kind: 'more_in_total', extraPerPerson: Math.round(extraInTotal / outing.trips.length) };
  }
  if (isMuchLonger) return { kind: 'much_farther', extraMinutes };
  return { kind: extraMinutes > ABOUT_THE_SAME_MINUTES ? 'longer' : 'about_same', extraMinutes };
}

/** Counted as "much farther" in the title. */
export const isFar = ({ kind }: Comparison) => kind === 'much_farther' || kind === 'more_in_total';

/** The most each person pays, in words. An unknown price is never shown as ₱0 or free. */
export function priceWords({ stops, needs_ferry }: Pick<Outing, 'stops' | 'needs_ferry'>): { text: string; spoken: string } {
  const known = stops.reduce((sum, { price_pesos }) => sum + (price_pesos ?? 0), 0);
  const unknown = stops.filter(({ price_pesos }) => price_pesos === null).length;
  const isOneStop = stops.length === 1;
  const inTotal = isOneStop || unknown > 0 || needs_ferry ? '' : ' in total';
  const unknownWords = unknown === 1 ? '1 price unknown' : `${unknown} prices unknown`;

  const words = () => {
    if (known > 0 && unknown > 0) {
      return { text: `Up to ${pesos(known)} + ${unknownWords}`, spoken: `Up to ${groupDigits(known)} pesos each, plus ${unknownWords}` };
    }
    if (known > 0) {
      return { text: `Up to ${pesos(known)}${isOneStop ? '' : ' each'}${inTotal}`, spoken: `Up to ${groupDigits(known)} pesos each${inTotal}` };
    }
    if (unknown > 0) return same(isOneStop ? 'Price unknown' : unknownWords);
    return same(stops.some(({ category }) => category === 'mall') ? 'Free to enter' : 'Free');
  };

  const { text, spoken } = words();
  if (!needs_ferry) return { text, spoken };
  return { text: `${text} + ${isOneStop ? 'ferry' : 'ferry fare'}`, spoken: `${spoken}, plus the ferry fare` };
}

const same = (words: string) => ({ text: words, spoken: words });
