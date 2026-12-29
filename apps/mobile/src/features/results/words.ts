import type { Outing } from '@aha/api';

import { pesos, spokenTime, stopLabel, tripTime, type Stops } from '../../components';
import { compareWithFirst, isFar, longestOwner, personTravels, priceWords, type Comparison, type Person } from '../../outing';

export const count = (amount: number, one: string, many: string) => `${amount} ${amount === 1 ? one : many}`;

/** One stop is a place, several are an outing. */
export const resultNoun = (stopCount: number) => (stopCount === 1 ? 'place' : 'outing');

/** With one stop it is a trip. With several, the travel between them is added. */
const travelNoun = (stopCount: number) => (stopCount === 1 ? 'trip' : 'travel');

const stopCountOf = (outings: Outing[]) => outings[0]?.stops.length ?? 0;

/** "3 fair places, 2 much farther", so a far result is never called fair. */
export function resultsTitle(outings: Outing[], isForAnything = false): string {
  const noun = resultNoun(stopCountOf(outings));
  // Only the quickest outing from each first stop is shown, or the fairest place of each kind, so others may fit.
  if (outings.length === 1) return noun === 'place' && !isForAnything ? '1 place fits' : `1 ${noun} found`;
  const far = outings.filter((_outing, index) => isFar(compareWithFirst(outings, index))).length;
  const fair = count(outings.length - far, `fair ${noun}`, `fair ${noun}s`);
  return far > 0 ? `${fair}, ${far} much farther` : fair;
}

/** All within 5 minutes of number 1. That is too close to call one of them the fairest. */
const areAllAboutSame = (outings: Outing[]) =>
  outings.length > 1 && outings.every((_outing, index) => index === 0 || compareWithFirst(outings, index).kind === 'about_same');

const FAIREST_LEFT = "Fairest of what's left.";

export function whyFairest(outings: Outing[], isAfterDecline = false, isForAnything = false): string {
  const [first, second] = outings;
  const travel = travelNoun(stopCountOf(outings));
  if (!first || !second) {
    if (isForAnything) return 'Only 1 kind of place fits.';
    if (stopCountOf(outings) === 1) return 'Nothing to compare it with.';
    return isAfterDecline ? FAIREST_LEFT : 'The quickest outing that fits.';
  }
  if (areAllAboutSame(outings)) return 'All about equally fair. Pick the one you like.';
  if (isAfterDecline) return FAIREST_LEFT;
  if (first.trips.length === 1) return `Fairest means your shortest ${travel}.`;

  const isOutOfOrder = outings.some(
    ({ longest_total_minutes }, index) => longest_total_minutes < (outings[index - 1]?.longest_total_minutes ?? 0),
  );
  if (isOutOfOrder) {
    return `Fairest means the longest ${travel} is the shortest, unless the group travels far more in total.`;
  }
  if (first.longest_total_minutes === second.longest_total_minutes) {
    return first.group_total_minutes === second.group_total_minutes
      ? '1 and 2 are equally fair.'
      : `1 and 2 tie on longest ${travel}. 1 is less in total.`;
  }
  return `Fairest means the longest ${travel} is the shortest.`;
}

/** The first is only called the fairest when there is something to compare it with. */
const isFairest = (outings: Outing[], index: number) => index === 0 && outings.length > 1 && !areAllAboutSame(outings);

const fairestWord = (isAfterDecline: boolean) => (isAfterDecline ? 'Fairest left' : 'Fairest');

/** On an opened outing: "1 Fairest", "Outing 4" or "Place 4". */
export function outingTag(outings: Outing[], index: number, isAfterDecline = false): string {
  if (isFairest(outings, index)) return `1 ${fairestWord(isAfterDecline)}`;
  return `${stopCountOf(outings) === 1 ? 'Place' : 'Outing'} ${index + 1}`;
}

/** What was picked, for above the title: "Cafes, then Games, up to ₱700 each". */
export function choiceWords(stops: Stops, pricePesos: number | null): string {
  const isOneStop = stops.length === 1;
  const names = stops.map((stop) => (stop === 'games' && !isOneStop ? 'Games' : stopLabel(stop)));
  const what = stops.length > 2 ? `${stops.length} stops` : names.join(', then ');
  if (pricePesos === null) return what;
  if (pricePesos === 0) return `${what}, free only`;
  return `${what}, up to ${pesos(pricePesos)}${isOneStop ? '' : ' each'}`;
}

const KIND_WORDS: Record<string, string> = {
  mall: 'Mall',
  restaurant: 'Restaurant',
  cafe: 'Cafe',
  games: 'Games',
  karting: 'Karting',
  karaoke: 'Karaoke',
  beach: 'Beach',
  attraction: 'Attraction',
};

export type CardWords = {
  /** "Fairest", or "Fairest left" after a decline. The card is then bigger than the rest. Null on other cards. */
  fairestTag: string | null;
  /** "Ben's trip". */
  owner: string;
  /** Under the time: "+12 min". Null on the first card, and on every card when the line above the list says it for all. */
  difference: string | null;
  /** "Much farther, ferry". Null on a card that isn't far. */
  farTag: string | null;
  /** "Up to ₱360 each in total", or "Karting · Up to ₱950" in Games and activities with one stop, and for "anything". */
  price: string;
  /** The whole card, for VoiceOver. */
  spoken: string;
};

export function cardWords(outings: Outing[], index: number, people: Person[], isAfterDecline = false, isForAnything = false): CardWords | null {
  const outing = outings[index];
  const [firstStop] = outing?.stops ?? [];
  if (!outing || !firstStop) return null;

  const { stops, needs_ferry: needsFerry } = outing;
  const isOneStop = stops.length === 1;
  const travel = travelNoun(stops.length);
  const allAboutSame = areAllAboutSame(outings);
  const fairestTag = isFairest(outings, index) ? fairestWord(isAfterDecline) : null;
  const comparison = compareWithFirst(outings, index);
  const spokenComparison = allAboutSame ? null : spokenDifference(comparison, `${resultNoun(stops.length)} 1`);
  const travels = personTravels(outing, people);
  const price = priceWords(outing);
  const kind = isForAnything || (isOneStop && firstStop.category === 'games') ? KIND_WORDS[firstStop.kind] : undefined;
  const longest = `Longest ${travel}, without traffic, about ${spokenTime(outing.longest_total_minutes)}, ${longestOwner(travels)}`;

  return {
    fairestTag,
    owner: longestOwner(travels, travel),
    difference: allAboutSame ? null : differenceWords(comparison),
    farTag: farWords(comparison, needsFerry),
    price: [kind, price.text].filter(Boolean).join(' · '),
    spoken: [
      fairestTag ? `1, ${fairestTag.toLowerCase()}` : index + 1,
      ...stops.map(({ name }, position) => (isOneStop ? name : `Stop ${position + 1}, ${name}`)),
      ...(comparison.kind === 'more_in_total'
        ? [spokenComparison, longest]
        : [longest, spokenComparison]),
      needsFerry && 'Needs a ferry',
      kind,
      price.spoken,
      isOneStop && firstStop.municipality,
    ]
      .filter(Boolean)
      .map((part) => `${part}.`)
      .join(' '),
  };
}

const LITTLE_EXTRA_PER_PERSON = 15;

function differenceWords(comparison: Comparison): string | null {
  switch (comparison.kind) {
    case 'first':
      return null;
    case 'more_in_total':
      return comparison.extraPerPerson > LITTLE_EXTRA_PER_PERSON ? `avg +${tripTime(comparison.extraPerPerson)}` : null;
    case 'about_same':
      return 'About the same';
    default:
      return `+${tripTime(comparison.extraMinutes)}`;
  }
}

function farWords(comparison: Comparison, needsFerry: boolean): string | null {
  if (!isFar(comparison)) return null;
  return `${comparison.kind === 'more_in_total' ? 'More in total' : 'Much farther'}${needsFerry ? ', ferry' : ''}`;
}

function spokenDifference(comparison: Comparison, first: string): string | null {
  switch (comparison.kind) {
    case 'first':
      return null;
    case 'more_in_total':
      return comparison.extraPerPerson > LITTLE_EXTRA_PER_PERSON
        ? `More travel for the group: about ${spokenTime(comparison.extraPerPerson)} more per person than ${first}, on average`
        : `More travel for the group than ${first}`;
    case 'about_same':
      return `About the same as ${first}`;
    case 'longer':
      return `${spokenTime(comparison.extraMinutes)} longer than ${first}`;
    case 'much_farther':
      return `Much farther, ${spokenTime(comparison.extraMinutes)} longer than ${first}`;
  }
}
