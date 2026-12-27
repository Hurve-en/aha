import type { Outing } from '@aha/api';

import { spokenTime, tripTime } from '../../components';
import { compareWithFirst, longestOwner, personTravels, type Person, type PersonTravel } from '../../outing';

/** From this many extra minutes, a trip is "much longer" for someone. The same limit as "Much farther" on a row. */
const MUCH_LONGER_MINUTES = 15;

type Compared = {
  outings: Outing[];
  index: number;
  outing: Outing;
  people: Person[];
  travels: PersonTravel[];
  /** What a result is called: "place" with one stop, "outing" with more. */
  noun: 'place' | 'outing';
  time: (minutes: number) => string;
};

/** Whether an outing is fair, in words. `spoken` is the same for VoiceOver, with times in full. */
export function fairnessWords(outings: Outing[], index: number, people: Person[]) {
  const wordsWith = (time: Compared['time']) => {
    const outing = outings[index];
    if (!outing) return { title: '', details: [] };
    const noun = outing.stops.length > 1 ? 'outing' : 'place';
    const compared: Compared = { outings, index, outing, people, travels: personTravels(outing, people), noun, time };
    return { title: titleOf(compared), details: detailsOf(compared) };
  };
  const spoken = wordsWith(spokenTime);
  return {
    ...wordsWith(tripTime),
    spoken: [`${spoken.title}.`, ...spoken.details].join(' '),
  };
}

function titleOf(compared: Compared): string {
  const { outings, index, outing, travels, noun, time } = compared;
  const comparison = compareWithFirst(outings, index);
  const thing = noun === 'outing' ? 'travel' : 'trip';

  if (comparison.kind === 'first') {
    const whose = travels.length === 1 ? `Your ${thing}` : `Longest ${thing}`;
    return `${whose}: about ${time(outing.longest_total_minutes)}${noun === 'outing' ? ', empty roads' : ' on empty roads'}`;
  }
  if (comparison.kind === 'more_in_total') return groupTravelTitle(compared);
  if (comparison.extraMinutes > 0) return `About ${time(comparison.extraMinutes)} longer than ${noun} 1`;
  return outing.group_total_minutes === outings[0]?.group_total_minutes
    ? `Same longest ${thing} and same total as ${noun} 1`
    : `Same longest ${thing} as ${noun} 1, more travel in total`;
}

/** Who gains and who loses in an outing that is much more travel for the group. */
function groupTravelTitle({ outings, people, travels, noun }: Compared): string {
  const extraFor = ({ person, totalMinutes }: PersonTravel) =>
    totalMinutes - (outings[0]?.trips[people.indexOf(person)]?.total_minutes ?? 0);
  const gaining = travels.filter((travel) => extraFor(travel) < 0);
  if (gaining.length === 0) return `Much more travel for the group than ${noun} 1`;

  const everyoneElse = travels.filter((travel) => !gaining.includes(travel));
  const names = gaining.length > 2 ? `${gaining.length} people` : gaining.map(nameOf).join(' and ');
  return everyoneElse.every((travel) => extraFor(travel) > MUCH_LONGER_MINUTES)
    ? `Shorter for ${names}, but much longer for everyone else`
    : `Shorter for ${names}, but much more travel for the group`;
}

function detailsOf(compared: Compared): string[] {
  const { outings, index, noun, time } = compared;
  const comparison = compareWithFirst(outings, index);
  const tripHome = noun === 'outing' ? "The trip home isn't counted." : null;
  if (comparison.kind === 'more_in_total') {
    return present([tripHome, `About ${time(comparison.extraPerPerson)} more per person, on average.`]);
  }
  return present([lowerOutings(compared) ?? longestTrip(compared), tripHome]);
}

/** Only for the first one: why a lower one can have a shorter longest trip, or how far the others are. */
function lowerOutings({ outings, index, outing, noun, time }: Compared): string | null {
  if (index > 0) return null;
  const longest = outings.slice(1).map(({ longest_total_minutes }) => longest_total_minutes);
  const shortest = Math.min(...longest);
  if (shortest < outing.longest_total_minutes) {
    return `Some lower ${noun}s have a shorter longest ${noun === 'outing' ? 'travel' : 'trip'}, but add much more travel for the group.`;
  }
  if (noun === 'outing' || longest.length === 0) return null;
  const farthest = Math.max(...longest);
  const range = shortest === farthest ? time(shortest) : `${time(shortest)} to ${time(farthest)}`;
  return `Longest at the ${longest.length === 1 ? 'other place' : 'others'}: ${range}.`;
}

/** With several stops the tiles say it, because the trip home needs the line. */
function longestTrip({ outing, travels, noun, time }: Compared): string | null {
  if (noun === 'outing' || travels.length === 1) return null;
  const minutes = time(outing.longest_total_minutes);
  return travels.filter(({ isLongest }) => isLongest).length === 1
    ? `${longestOwner(travels, 'trip')} is the longest, ${minutes}.`
    : `${longestOwner(travels)} have the longest trip, ${minutes}.`;
}

/** Names everyone whose own trip needs a ferry. A ferry between stops belongs to no one. */
export function ferryWords({ stops }: Outing, travels: PersonTravel[]): string | null {
  const hasFerryBetween = stops.some(({ from_previous_stop: leg }) => leg?.needs_ferry);
  const travellers = travels.filter(({ toFirstStop }) => toFirstStop.needs_ferry);
  const [first] = travellers;
  if (!first && !hasFerryBetween) return null;

  const leaveOut = (times: string) =>
    `${times} out ferry boarding and waiting, which can add a lot. Ferry fares aren't in the price.`;
  if (!first) return leaveOut('These times leave');
  if (travellers.length === 1 && !hasFerryBetween) return leaveOut(`${ownTime(first.person)} leaves`);

  const need = travellers.length === 1 ? 'Needs' : 'Need';
  const names = travellers.map(nameOf);
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
  return `${need} a ferry${stops.length > 1 ? ' to stop 1' : ''}: ${list}. ${leaveOut('These times leave')}`;
}

export function spokenStop({ stops }: Outing, index: number): string {
  const stop = stops[index];
  const leg = stop?.from_previous_stop;
  const travel = leg ? `${spokenTime(leg.minutes)} from stop ${index}${leg.needs_ferry ? SPOKEN_FERRY : ''}` : "Each person's own trip";
  return `Stop ${index + 1}, ${stop?.name}. ${travel}.`;
}

export function spokenTravel({ person, toFirstStop, betweenMinutes, totalMinutes, isLongest }: PersonTravel, isAlone: boolean): string {
  const name = person.sharesName ? `${person.name} from ${person.origin.name}` : person.name;
  const total = `${spokenTime(totalMinutes)}${betweenMinutes > 0 ? ' in total' : ''}`;
  const ferry = toFirstStop.needs_ferry ? SPOKEN_FERRY : '';
  const parts =
    betweenMinutes > 0
      ? ` ${spokenTime(toFirstStop.minutes)} to stop 1${ferry}, then ${spokenTime(betweenMinutes)} between stops.`
      : ferry && ' By ferry, without boarding or waiting.';
  return `${name}, ${total}${isLongest && !isAlone ? ', longest' : ''}.${parts}`;
}

const SPOKEN_FERRY = ', by ferry, without boarding or waiting';

/** "35 + 14" or "1h 02 + 38". Breaks only before the plus sign. */
export function sumWords({ toFirstStop, betweenMinutes }: PersonTravel): string {
  const short = (minutes: number) => tripTime(minutes).replace(/ min$|m$/, '').replace(' ', NO_BREAK);
  return `${short(toFirstStop.minutes)} +${NO_BREAK}${short(betweenMinutes)}`;
}

const NO_BREAK = '\u00a0';

/** "Ben", "you", or "Ana from Guava" when another Ana is coming. */
const nameOf = (travel: PersonTravel) => longestOwner([{ ...travel, isLongest: true }]);

const ownTime = ({ name, isOrganizer, sharesName, origin }: Person) =>
  isOrganizer ? 'Your time' : `${name}'s time${sharesName ? ` from ${origin.name}` : ''}`;

const present = (lines: (string | null)[]) => lines.filter((line) => line !== null);
