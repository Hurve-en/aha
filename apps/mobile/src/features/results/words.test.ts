import { expect, test } from '@jest/globals';
import type { Outing, SuggestOutingsResponse } from '@aha/api';

import {
  farFriendOutings,
  farFriendPlan,
  ferryBetweenStops,
  fiveOutings,
  fivePlaces,
  oneOuting,
  samplePlan,
  tiedOutings,
  twoOutings,
} from '../../fixtures';
import { matchPeople } from '../../outing';
import type { PlanState } from '../../plan';
import { choiceWords, resultsTitle, cardWords, whyFairest } from './words';

const wordsOf = ({ outings, origins }: SuggestOutingsResponse, index: number, { travellers }: PlanState = samplePlan) =>
  cardWords(outings, index, matchPeople(travellers, origins));

/** Outings with these longest and group times, and nothing else changed. */
const timed = (...times: [longest: number, group: number][]): Outing[] =>
  times.map(([longest, group]) => {
    const [sample] = tiedOutings.outings;
    if (!sample) throw new Error('The sample outing is missing');
    return { ...sample, longest_total_minutes: longest, group_total_minutes: group };
  });

test.each([
  ['5 places, 2 of them far', fivePlaces, '3 fair places, 2 much farther'],
  ['5 outings, 2 of them far', fiveOutings, '3 fair outings, 2 much farther'],
  ['rows moved down count as far', farFriendOutings, '1 fair place, 2 much farther'],
  ['none far', twoOutings, '2 fair outings'],
  ['1 outing', oneOuting, '1 outing found'],
  ['1 place', { ...fivePlaces, outings: fivePlaces.outings.slice(0, 1) }, '1 place fits'],
])('the title counts what is fair: %s', (_case, { outings }, title) => {
  expect(resultsTitle(outings)).toBe(title);
});

const ALL_FAIR = 'All about equally fair. Pick the one you like.';

test.each([
  ['1 stop', fivePlaces.outings, 'Fairest means the longest trip is the shortest.'],
  ['several stops', fiveOutings.outings, 'Fairest means the longest travel is the shortest.'],
  [
    'a lower row has a shorter longest trip',
    farFriendOutings.outings,
    'Fairest means the longest trip is the shortest, unless the group travels far more in total.',
  ],
  ['a tie, decided by the total', timed([40, 90], [40, 95], [46, 99]), '1 and 2 tie on longest trip. 1 is less in total.'],
  ['a full tie', timed([40, 90], [40, 90], [46, 99]), '1 and 2 are equally fair.'],
  ['all within 5 minutes', timed([40, 90], [43, 80], [45, 99]), ALL_FAIR],
  ['the last 6 minutes longer', timed([40, 90], [43, 80], [46, 99]), 'Fairest means the longest trip is the shortest.'],
  ['1 place', fivePlaces.outings.slice(0, 1), 'Nothing to compare it with.'],
  ['1 outing', oneOuting.outings, 'The quickest outing that fits.'],
])('says why number 1 is first: %s', (_case, outings, why) => {
  expect(whyFairest(outings)).toBe(why);
});

test('after a decline, the only outing left is not called the quickest', () => {
  expect(whyFairest(oneOuting.outings, true)).toBe("Fairest of what's left.");
});

test('says why number 1 is first when only the organizer goes', () => {
  const alone = fivePlaces.outings.map((outing) => ({ ...outing, trips: outing.trips.slice(0, 1) }));

  expect(whyFairest(alone)).toBe('Fairest means your shortest trip.');
});

test.each([
  [{ stops: ['restaurant'], pricePesos: null }, 'Restaurants'],
  [{ stops: ['games'], pricePesos: 300 }, 'Games and activities, up to ₱300'],
  [{ stops: ['mall'], pricePesos: 0 }, 'Malls, free only'],
  [{ stops: ['cafe', 'games'], pricePesos: 700 }, 'Cafes, then Games, up to ₱700 each'],
  [{ stops: ['mall', 'cafe', 'games'], pricePesos: 1200 }, '3 stops, up to ₱1,200 each'],
] as const)('sums up what was picked: %j', ({ stops, pricePesos }, words) => {
  expect(choiceWords([...stops], pricePesos)).toBe(words);
});

test('a card moved down keeps "Fairest" on number 1, however close the longest trips are', () => {
  const [first, second] = timed([40, 100], [38, 220]);
  if (!first || !second) throw new Error('The sample outings are missing');

  expect(whyFairest([first, { ...second, moved_down: true }])).not.toBe(ALL_FAIR);
});

test.each([
  ['the first', fivePlaces, 0, null, null],
  ['6 minutes longer', fivePlaces, 1, '+6 min', null],
  ['much farther', fivePlaces, 3, '+20 min', 'Much farther'],
  ['about the same', { ...tiedOutings, outings: timed([40, 90], [44, 95], [46, 99]) }, 1, 'About the same', null],
  ['all about the same, said once above the list', twoOutings, 1, null, null],
])('compares a card with number 1: %s', (_case, answer, index, difference, farTag) => {
  expect(wordsOf(answer, index)).toMatchObject({ difference, farTag });
});

test('a card that was moved down says the extra travel, and never a minus or "same"', () => {
  expect(wordsOf(farFriendOutings, 1, farFriendPlan)).toMatchObject({
    difference: 'avg +2h 01m',
    farTag: 'More in total, ferry',
  });
});

test('a card that was moved down for little extra travel shows only the tag', () => {
  const [first, second] = timed([40, 100], [38, 140]);
  if (!first || !second) throw new Error('The sample outings are missing');
  const answer = { ...tiedOutings, outings: [first, { ...second, moved_down: true }] };

  expect(wordsOf(answer, 1)).toMatchObject({ difference: null, farTag: 'More in total' });
});

test.each([
  [
    'the fairest place',
    fivePlaces,
    0,
    '1, fairest. Sample Grill. Longest trip, without traffic, about 35 minutes, Ben. Up to 112 pesos each. Sample City.',
  ],
  [
    'a longer trip',
    fivePlaces,
    2,
    '3. Test Noodles. Longest trip, without traffic, about 47 minutes, Ana. 12 minutes longer than place 1. Up to 636 pesos each. Guava.',
  ],
  [
    'much farther, with an unknown price',
    fivePlaces,
    4,
    '5. Hill View. Longest trip, without traffic, about 1 hour 22 minutes, Ana. Much farther, 47 minutes longer than place 1. Price unknown. Guava.',
  ],
  [
    'several stops',
    twoOutings,
    1,
    '2. Stop 1, Test Mall. Stop 2, Test Coffee. Longest travel, without traffic, about 45 minutes, Ana. Up to 300 pesos each in total.',
  ],
  [
    'the only result, with a ferry between its stops',
    ferryBetweenStops,
    0,
    '1. Stop 1, Port Coffee. Stop 2, Island Bay. Longest travel, without traffic, about 3 hours 37 minutes, Ana. Needs a ferry. Up to 1,350 pesos each, plus the ferry fare.',
  ],
])('VoiceOver reads a card as one sentence: %s', (_case, answer, index, spoken) => {
  expect(wordsOf(answer, index)?.spoken).toBe(spoken);
});

test('VoiceOver hears first why a card was moved down', () => {
  expect(wordsOf(farFriendOutings, 1, farFriendPlan)?.spoken).toBe(
    '2. Other Island Beach. More travel for the group: about 2 hours 1 minute more per person than place 1, on average. Longest trip, without traffic, about 3 hours 27 minutes, Cai. Needs a ferry. Up to 160 pesos each, plus the ferry fare. Banana.',
  );
});
