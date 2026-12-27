import { expect, test } from '@jest/globals';
import type { SuggestedPlace, SuggestResponse } from '@aha/api';

import { areas, ferryPlaces, ferryPlan, samplePlan, threePlaces, tiedPlaces } from '../../fixtures';
import { ORGANIZER_ID, type Traveller } from '../../plan';
import { fairnessWords, longestTripOwner, matchPeople, personTrips } from './words';

const north = areas.find(({ id }) => id === 'guava');
const south = areas.find(({ id }) => id === 'coconut');
if (!north || !south) throw new Error('The sample areas are missing');

const you: Traveller = { id: ORGANIZER_ID, name: 'You', area: south };
const friend = (id: string, name: string, area = south): Traveller => ({ id, name, area });

/** A place where each traveller's trip takes the minutes at their position. */
function group(travellers: Traveller[], minutes: number[]) {
  const [sample] = threePlaces.places;
  if (!sample) throw new Error('The sample place is missing');
  const place: SuggestedPlace = {
    ...sample,
    trips: minutes.map((value) => ({ minutes: value, needs_ferry: false })),
    longest_trip_minutes: Math.max(...minutes),
    total_trip_minutes: minutes.reduce((sum, value) => sum + value, 0),
  };
  const origins = travellers.map(({ area }) => ({ area_id: area?.id ?? '', name: area?.name ?? '', lat: 10, lon: 123 }));
  return { place, people: matchPeople(travellers, origins) };
}

const at = ({ places }: SuggestResponse, index: number) => {
  const place = places[index];
  if (!place) throw new Error(`No sample place ${index}`);
  return place;
};

test('gives each person the trip at their own position, longest first', () => {
  const { place, people } = group([you, friend('a', 'Ana'), friend('b', 'Ben', north)], [12, 41, 30]);

  expect(personTrips(place, people).map(({ person, minutes }) => [person.name, minutes])).toEqual([
    ['Ana', 41],
    ['Ben', 30],
    ['You', 12],
  ]);
});

test('people with the same trip time stay in the order of the plan', () => {
  const { place, people } = group([you, friend('a', 'Ana'), friend('b', 'Ben')], [20, 20, 20]);

  expect(personTrips(place, people).map(({ person }) => person.name)).toEqual(['You', 'Ana', 'Ben']);
});

test.each([
  ['the organizer', [40, 20, 10], 'Your trip'],
  ['a friend', [10, 40, 20], "Ana's trip"],
  ['two people', [40, 40, 10], 'You and Ana'],
  ['everyone', [40, 40, 40], '3 people'],
])('says whose the longest trip is: %s', (_who, minutes, words) => {
  const { place, people } = group([you, friend('a', 'Ana'), friend('b', 'Ben')], minutes);

  expect(longestTripOwner(personTrips(place, people))).toBe(words);
});

test('tells two people with the same name apart by area, however the name is typed', () => {
  const { place, people } = group([you, friend('a', 'Ana'), friend('b', ' ana ', north)], [10, 20, 40]);

  expect(people.map(({ sharesName }) => sharesName)).toEqual([false, true, true]);
  expect(longestTripOwner(personTrips(place, people))).toBe("ana's trip from Guava");
});

test('never names two people the same way when they tie', () => {
  const { place, people } = group([you, friend('a', 'Ana'), friend('b', 'Ana', north)], [10, 40, 40]);

  expect(longestTripOwner(personTrips(place, people))).toBe('2 people');
});

function words(answer: SuggestResponse, index: number, travellers = samplePlan.travellers) {
  const people = matchPeople(travellers, answer.origins);
  return fairnessWords(answer.places, index, personTrips(at(answer, index), people));
}

test('explains place 1, then compares the others with it', () => {
  expect(words(threePlaces, 0)).toEqual({
    title: 'Without traffic, every trip is about 35 min or less',
    detail: 'Longest at the other places: 41 min and 47 min.',
    ferry: null,
  });
  expect(words(threePlaces, 1)).toEqual({
    title: 'About 6 min longer than the fairest place',
    detail: "Ana's trip is the longest, 41 min.",
    ferry: null,
  });
});

test('says what decided a tie', () => {
  expect(words(tiedPlaces, 1).title).toBe('Same longest trip as place 1, more travel in total');
});

test("doesn't claim more travel when the total is also the same", () => {
  const first = at(tiedPlaces, 0);
  const fullTie = { ...tiedPlaces, places: [first, { ...first, id: 'z-same-times' }] };

  expect(words(fullTie, 1).title).toBe('Same longest trip and total travel as place 1');
});

test('with one place, says whose trip is longest instead of comparing', () => {
  const alone = { ...threePlaces, places: threePlaces.places.slice(0, 1) };

  expect(words(alone, 0).detail).toBe("Ben's trip is the longest, 35 min.");
});

test('with one person, speaks only about their trip', () => {
  const { place, people } = group([you], [14]);

  expect(fairnessWords([place], 0, personTrips(place, people))).toEqual({
    title: 'Without traffic, your trip is about 14 min',
    detail: null,
    ferry: null,
  });
});

test('names a shared name by area in the ferry warning too', () => {
  const { place, people } = group([you, friend('a', 'Ana'), friend('b', 'Ana', north)], [10, 20, 40]);
  const trips = personTrips(place, people).map((trip) => ({ ...trip, needs_ferry: trip.minutes === 40 }));

  expect(fairnessWords([place], 0, trips).ferry).toBe("Ferry waiting makes Ana's time from Guava less exact.");
});

test('says whose time ferry waiting makes less exact', () => {
  const { travellers } = ferryPlan;

  expect(words(ferryPlaces, 0, travellers).ferry).toBe("Ferry waiting makes Ben's time less exact.");
  expect(words(ferryPlaces, 2, travellers).ferry).toBe("Ferry waiting makes 2 people's times less exact.");
});
