import type { Origin, SuggestedPlace, Trip } from '@aha/api';

import { tripTime } from '../../components';
import { ORGANIZER_ID, type Traveller } from '../../plan';
import type { MapPerson } from '../map/TripMap';

/** `sharesName` means the name alone doesn't say who this is, so show the area too. */
export type Person = MapPerson & { isOrganizer: boolean; sharesName: boolean };
export type PersonTrip = Trip & { person: Person; isLongest: boolean };

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Pairs travellers with the answer's origins. Both are in the order of the plan. */
export function matchPeople(travellers: Traveller[], origins: Origin[]): Person[] {
  return origins.flatMap((origin, index) => {
    const traveller = travellers[index];
    if (!traveller) return [];
    const sharesName = travellers.some(({ id, name }) => id !== traveller.id && sameName(name, traveller.name));
    return { name: traveller.name.trim(), origin, isOrganizer: traveller.id === ORGANIZER_ID, sharesName };
  });
}

/** Everyone's trip to one place, longest first. Matched by position before sorting, so nobody gets another's time. */
export function personTrips(place: SuggestedPlace, people: Person[]): PersonTrip[] {
  return people
    .flatMap((person, index) => {
      const trip = place.trips[index];
      return trip ? { ...trip, person, isLongest: trip.minutes === place.longest_trip_minutes } : [];
    })
    .sort((a, b) => b.minutes - a.minutes);
}

/** "Ben's trip", or who shares the longest one. */
export function longestTripOwner(trips: PersonTrip[]): string {
  const { only, group } = longestPeople(trips);
  return only ? owned(only, 'trip') : group;
}

/** The same for VoiceOver, after the minutes: "Ben" or "you". */
function spokenLongestTripOwner(trips: PersonTrip[]): string {
  const { only, group } = longestPeople(trips);
  if (!only) return group;
  if (only.isOrganizer) return 'you';
  return only.sharesName ? `${only.name} from ${only.origin.name}` : only.name;
}

export function spokenPersonTrip({ person, minutes, isLongest, needs_ferry }: PersonTrip): string {
  return [
    person.name,
    `from ${person.origin.name}`,
    spokenTime(minutes),
    isLongest && 'longest trip',
    needs_ferry && 'needs a ferry, waiting not included',
  ]
    .filter(Boolean)
    .join(', ');
}

/** Whether a place is fair, in words. `ferry` is more important than `detail`. */
export function fairnessWords(places: SuggestedPlace[], index: number, trips: PersonTrip[]) {
  return {
    title: fairnessTitle(places, index, trips),
    detail: fairnessDetail(places, index, trips),
    ferry: ferryWarning(trips),
  };
}

const PRICES = {
  1: { text: 'Under ₱200', spoken: 'Under 200 pesos each' },
  2: { text: '₱200–₱499', spoken: '200 to 499 pesos each' },
  3: { text: '₱500–₱999', spoken: '500 to 999 pesos each' },
  4: { text: '₱1,000+', spoken: '1,000 pesos or more each' },
};
const UNKNOWN_PRICE = { text: 'Price unknown', spoken: 'Price unknown' };

const priceOf = ({ price_level }: SuggestedPlace) => (price_level ? PRICES[price_level] : UNKNOWN_PRICE);

const KINDS_OF_GAMES: Partial<Record<SuggestedPlace['kind'], string>> = {
  games: 'Games',
  karting: 'Karting',
  karaoke: 'Karaoke',
};

const kindOf = ({ category, kind }: SuggestedPlace) => (category === 'games' ? KINDS_OF_GAMES[kind] : undefined);

/** "Under ₱200", or "Karting · ₱500–₱999" in Games and activities. */
export function kindAndPrice(place: SuggestedPlace): string {
  return [kindOf(place), priceOf(place).text].filter(Boolean).join(' · ');
}

export function spokenPlace(place: SuggestedPlace, number: number, trips: PersonTrip[]): string {
  return [
    number === 1 ? '1, fairest' : number,
    place.name,
    `Longest trip, without traffic, about ${spokenTime(place.longest_trip_minutes)}, ${spokenLongestTripOwner(trips)}`,
    place.needs_ferry && 'Needs a ferry',
    kindOf(place),
    priceOf(place).spoken,
    place.municipality,
  ]
    .filter(Boolean)
    .map((part) => `${part}.`)
    .join(' ');
}

export const count = (amount: number, one: string, many: string) => `${amount} ${amount === 1 ? one : many}`;

function longestPeople(trips: PersonTrip[]): { only: Person | null; group: string } {
  const people = trips.filter(({ isLongest }) => isLongest).map(({ person }) => person);
  const [first, second] = people;
  if (first && !second) return { only: first, group: first.name };
  const canNameBoth = first && second && people.length === 2 && !first.sharesName && !second.sharesName;
  return { only: null, group: canNameBoth ? `${first.name} and ${second.name}` : `${people.length} people` };
}

function owned({ name, isOrganizer, sharesName, origin }: Person, thing: string): string {
  if (isOrganizer) return `Your ${thing}`;
  return sharesName ? `${name}'s ${thing} from ${origin.name}` : `${name}'s ${thing}`;
}

function fairnessTitle(places: SuggestedPlace[], index: number, trips: PersonTrip[]): string {
  const place = places[index];
  const fairest = places[0];
  if (!place || !fairest) return '';
  const longest = tripTime(place.longest_trip_minutes);
  if (index === 0) {
    return trips.length === 1
      ? `Without traffic, your trip is about ${longest}`
      : `Without traffic, every trip is about ${longest} or less`;
  }

  const extra = place.longest_trip_minutes - fairest.longest_trip_minutes;
  if (extra > 0) return `About ${tripTime(extra)} longer than the fairest place`;
  return place.total_trip_minutes > fairest.total_trip_minutes
    ? 'Same longest trip as place 1, more travel in total'
    : 'Same longest trip and total travel as place 1';
}

function fairnessDetail(places: SuggestedPlace[], index: number, trips: PersonTrip[]): string | null {
  const others = places.slice(1).map((place) => tripTime(place.longest_trip_minutes));
  if (index === 0 && others.length > 0) {
    return `Longest at the other ${others.length === 1 ? 'place' : 'places'}: ${others.join(' and ')}.`;
  }
  const [longest] = trips;
  if (!longest || trips.length === 1) return null;
  const { only, group } = longestPeople(trips);
  const time = tripTime(longest.minutes);
  return only ? `${owned(only, 'trip')} is the longest, ${time}.` : `${group} have the longest trip, ${time}.`;
}

function ferryWarning(trips: PersonTrip[]): string | null {
  const people = trips.filter(({ needs_ferry }) => needs_ferry).map(({ person }) => person);
  const [first] = people;
  if (!first) return null;
  const whose = people.length > 1 ? `${people.length} people's times` : first.isOrganizer ? 'your time' : owned(first, 'time');
  return `Ferry waiting makes ${whose} less exact.`;
}

function spokenTime(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours > 0 && count(hours, 'hour', 'hours'), (rest > 0 || hours === 0) && count(rest, 'minute', 'minutes')]
    .filter(Boolean)
    .join(' ');
}
