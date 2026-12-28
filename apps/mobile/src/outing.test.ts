import { expect, test } from '@jest/globals';
import type { Outing, CategoryId, SuggestOutingsResponse } from '@aha/api';

import {
  farFriendOutings,
  farFriendPlan,
  ferryBetweenStops,
  fiveOutings,
  fivePlaces,
  samplePlan,
  tiedOutings,
  twoOutings,
} from './fixtures';
import { compareWithFirst, isFar, longestOwner, matchPeople, personTravels, priceWords } from './outing';
import type { PlanState } from './plan';

const travelsOf = (plan: PlanState, { outings, origins }: SuggestOutingsResponse, index: number) => {
  const outing = outings[index];
  if (!outing) throw new Error('No such outing');
  return personTravels(outing, matchPeople(plan.travellers, origins));
};

test('gives each person their own time, longest first', () => {
  const travels = travelsOf(farFriendPlan, farFriendOutings, 0);

  expect(travels.map(({ person, totalMinutes }) => [person.name, totalMinutes])).toEqual([
    ['Ben', 229],
    ['Cai', 34],
    ['You', 29],
    ['Ana', 24],
  ]);
  expect(travels.map(({ isLongest }) => isLongest)).toEqual([true, false, false, false]);
});

test('only people whose own trip needs a ferry are marked, one in the city and all four on the island', () => {
  const withFerry = (index: number) =>
    travelsOf(farFriendPlan, farFriendOutings, index)
      .filter(({ toFirstStop }) => toFirstStop.needs_ferry)
      .map(({ person }) => person.name);

  expect(withFerry(0)).toEqual(['Ben']);
  expect(withFerry(1).sort()).toEqual(['Ana', 'Ben', 'Cai', 'You']);
});

test('keeps the travel between stops apart from one person', () => {
  for (const { toFirstStop, betweenMinutes, totalMinutes } of travelsOf(samplePlan, ferryBetweenStops, 0)) {
    expect(toFirstStop.needs_ferry).toBe(false);
    expect(betweenMinutes).toBeGreaterThan(0);
    expect(toFirstStop.minutes + betweenMinutes).toBe(totalMinutes);
  }
});

test('names whose travel is the longest', () => {
  const travels = travelsOf(farFriendPlan, farFriendOutings, 0);
  expect(longestOwner(travels, 'trip')).toBe("Ben's trip");
  expect(longestOwner(travels, 'travel')).toBe("Ben's travel");

  const [first, second, third] = travels.map((travel) => ({ ...travel, isLongest: true }));
  if (!first || !second || !third) throw new Error('Three people are needed');
  expect(longestOwner([first, second], 'trip')).toBe('Ben and Cai');
  expect(longestOwner([first, second, third], 'trip')).toBe('3 people');
  expect(longestOwner([third], 'trip')).toBe('Your trip');
  expect(longestOwner([third])).toBe('you');
  expect(longestOwner([first])).toBe('Ben');
});

test('tells two friends with the same name apart by area', () => {
  const travellers = samplePlan.travellers.map((traveller, index) => (index > 0 ? { ...traveller, name: 'Ana' } : traveller));
  const people = matchPeople(travellers, fivePlaces.origins);
  const outing = fivePlaces.outings[0];
  if (!outing) throw new Error('No outing');

  const [longest] = personTravels(outing, people);

  expect(longestOwner(personTravels(outing, people), 'trip')).toBe(`Ana's trip from ${longest?.person.origin.name}`);
});

test('compares with the first outing the way the design says', () => {
  const compare = ({ outings }: SuggestOutingsResponse) => outings.map((_, index) => compareWithFirst(outings, index));

  expect(compare(farFriendOutings)).toEqual([
    { kind: 'first' },
    { kind: 'more_in_total', extraPerPerson: 121 },
    { kind: 'more_in_total', extraPerPerson: 119 },
  ]);
  expect(compare(tiedOutings)[1]).toEqual({ kind: 'about_same', extraMinutes: 0 });
  expect(compare(farFriendOutings).map(isFar)).toEqual([false, true, true]);
  expect(compare(twoOutings).map(isFar)).toEqual([false, false]);
});

const outingWith = (change: Partial<Outing>): Outing => {
  const outing = fivePlaces.outings[0];
  if (!outing) throw new Error('No outing');
  return { ...outing, ...change };
};

test.each([
  [5, 'about_same'],
  [6, 'longer'],
  [15, 'longer'],
  [16, 'much_farther'],
])('%i minutes longer is %s', (extra, kind) => {
  const first = outingWith({});
  const next = outingWith({ longest_total_minutes: first.longest_total_minutes + extra });

  expect(compareWithFirst([first, next], 1)).toEqual({ kind, extraMinutes: extra });
});

test('a moved-down outing that helps nobody and is much longer is just much farther', () => {
  const first = outingWith({});
  const later = (extra: number) =>
    outingWith({
      moved_down: true,
      longest_total_minutes: first.longest_total_minutes + extra,
      group_total_minutes: first.group_total_minutes + extra * first.trips.length,
      trips: first.trips.map((trip) => ({ ...trip, total_minutes: trip.total_minutes + extra })),
    });

  expect(compareWithFirst([first, later(40)], 1)).toEqual({ kind: 'much_farther', extraMinutes: 40 });
  expect(compareWithFirst([first, later(15)], 1)).toEqual({ kind: 'more_in_total', extraPerPerson: 15 });
});

function priced(prices: (number | null)[], { needs_ferry = false, category = 'cafe' as CategoryId } = {}) {
  const stop = fiveOutings.outings[0]?.stops[1];
  if (!stop) throw new Error('No stop');
  return priceWords({ needs_ferry, stops: prices.map((price_pesos) => ({ ...stop, category, price_pesos })) });
}

test.each([
  [[0, 160, 200], 'Up to ₱360 each in total', 'Up to 360 pesos each in total'],
  [[460], 'Up to ₱460', 'Up to 460 pesos each'],
  [[0, 300, null], 'Up to ₱300 + 1 price unknown', 'Up to 300 pesos each, plus 1 price unknown'],
  [[300, null, null], 'Up to ₱300 + 2 prices unknown', 'Up to 300 pesos each, plus 2 prices unknown'],
  [[0, null], '1 price unknown', '1 price unknown'],
  [[null, null], '2 prices unknown', '2 prices unknown'],
  [[null], 'Price unknown', 'Price unknown'],
  [[0, 0], 'Free', 'Free'],
])('prices %j read "%s"', (prices, text, spoken) => {
  expect(priced(prices)).toEqual({ text, spoken });
});

test('a mall is free to enter', () => {
  expect(priced([0], { category: 'mall' }).text).toBe('Free to enter');
});

test.each([
  [[600, 750], 'Up to ₱1,350 each + ferry fare', 'Up to 1,350 pesos each, plus the ferry fare'],
  [[160], 'Up to ₱160 + ferry', 'Up to 160 pesos each, plus the ferry fare'],
  [[0], 'Free + ferry', 'Free, plus the ferry fare'],
  [[null], 'Price unknown + ferry', 'Price unknown, plus the ferry fare'],
])('prices %j with a ferry read "%s"', (prices, text, spoken) => {
  expect(priced(prices, { needs_ferry: true })).toEqual({ text, spoken });
});
