import type { Outing, OutingStop } from '@aha/api';

import { shortTime, spokenTime, tripTime } from '../../components';
import { compareWithFirst, longestOwner, MUCH_FARTHER_MINUTES, personTravels, type Person, type PersonTravel } from '../../outing';

type Compared = {
  outings: Outing[];
  index: number;
  outing: Outing;
  travels: PersonTravel[];
  /** What a result is called: "place" with one stop, "outing" with more. */
  noun: 'place' | 'outing';
  time: (minutes: number) => string;
};

/**
 * The sentence beside an opened outing's minutes, then how it compares with the first one.
 * `spoken` is the same for VoiceOver, with times in full.
 */
export function fairnessWords(outings: Outing[], index: number, people: Person[]) {
  const outing = outings[index];
  if (!outing) return { sentence: '', details: [], spoken: '' };

  const travels = personTravels(outing, people);
  const noun = outing.stops.length > 1 ? 'outing' : 'place';
  const longest = outing.longest_total_minutes;
  const sentence = `${longest < 60 ? 'minutes is' : 'is'} ${whose(travels, noun === 'outing' ? 'travel' : 'trip')}`;
  const detailsWith = (time: Compared['time']) => comparisonWords({ outings, index, outing, travels, noun, time });
  return {
    sentence,
    details: detailsWith(tripTime),
    spoken: [
      `${spokenTime(longest)} ${sentence.replace(/^minutes /, '')}`,
      ...detailsWith(spokenTime).map((detail) => (detail.endsWith('.') ? detail : `${detail}.`)),
    ].join(' '),
  };
}

function whose(travels: PersonTravel[], thing: 'travel' | 'trip'): string {
  if (travels.length === 1) return `your ${thing}.`;
  const longest = travels.filter(({ isLongest }) => isLongest);
  const [first] = longest;
  if (!first || longest.length > 1) return `the longest ${thing}. ${longestOwner(travels)} share it.`;
  const { name, isOrganizer, sharesName, origin } = first.person;
  return `the longest ${thing}. It's ${isOrganizer ? 'yours' : `${name}'s${sharesName ? `, from ${origin.name}` : ''}`}.`;
}

function comparisonWords(compared: Compared): string[] {
  const { outings, index, outing, noun, time } = compared;
  const comparison = compareWithFirst(outings, index);
  if (comparison.kind === 'first') return [];
  if (comparison.kind === 'more_in_total') {
    return [groupTravelWords(compared), `About ${time(comparison.extraPerPerson)} more per person, on average.`];
  }
  if (comparison.extraMinutes > 0) return [`About ${time(comparison.extraMinutes)} longer than ${noun} 1`];
  const thing = noun === 'outing' ? 'travel' : 'trip';
  return [
    outing.group_total_minutes === outings[0]?.group_total_minutes
      ? `Same longest ${thing} and same total as ${noun} 1`
      : `Same longest ${thing} as ${noun} 1, more travel in total`,
  ];
}

/** Who gains and who loses in an outing that is much more travel for the group. */
function groupTravelWords({ outings, travels, noun }: Compared): string {
  const extraFor = ({ person, totalMinutes }: PersonTravel) =>
    totalMinutes - (outings[0]?.trips[person.position]?.total_minutes ?? 0);
  const gaining = travels.filter((travel) => extraFor(travel) < 0);
  if (gaining.length === 0) return `Much more travel for the group than ${noun} 1`;

  const everyoneElse = travels.filter((travel) => !gaining.includes(travel));
  const names = gaining.length > 2 ? `${gaining.length} people` : gaining.map(nameOf).join(' and ');
  return everyoneElse.every((travel) => extraFor(travel) > MUCH_FARTHER_MINUTES)
    ? `Shorter for ${names}, but much longer for everyone else`
    : `Shorter for ${names}, but much more travel for the group`;
}

/** A ferry between stops belongs to no one, so then it is about all the times. */
export function ferryWords({ stops }: Outing, travels: PersonTravel[]): string | null {
  const travellers = travels.filter(({ toFirstStop }) => toFirstStop.needs_ferry);
  const [first] = travellers;
  const leaveOut = (times: string) =>
    `${times} out ferry boarding and waiting, which can add a lot. Ferry fares aren't in the price.`;

  if (stops.some(({ from_previous_stop: leg }) => leg?.needs_ferry)) return leaveOut('These times leave');
  if (!first) return null;
  return leaveOut(travellers.length === 1 ? `${ownTime(first.person)} leaves` : `${travellers.length} people's times leave`);
}

export function spokenStop(stops: OutingStop[], index: number): string {
  const stop = stops[index];
  if (stops.length === 1) return `${stop?.name}`;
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

/** "35 + 14" or "1h 02m + 38". Breaks only before the plus sign. */
export const sumWords = ({ toFirstStop, betweenMinutes }: PersonTravel) =>
  `${shortTime(toFirstStop.minutes).replace(' ', NO_BREAK)} +${NO_BREAK}${shortTime(betweenMinutes).replace(' ', NO_BREAK)}`;

const NO_BREAK = '\u00a0';

/** "Ben", "you", or "Ana from Guava" when another Ana is coming. */
const nameOf = (travel: PersonTravel) => longestOwner([{ ...travel, isLongest: true }]);

const ownTime = ({ name, isOrganizer, sharesName, origin }: Person) =>
  isOrganizer ? 'Your time' : `${name}'s time${sharesName ? ` from ${origin.name}` : ''}`;
