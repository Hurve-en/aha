import type { Outing } from '@aha/api';
import { describe, expect, test } from '@jest/globals';

import { fiveOutings, tenPeopleOutings, tenPeoplePlan } from '../../fixtures';
import { matchPeople, type Person } from '../../outing';
import { personLabels } from './labels';

/** At this zoom, 0.01 degrees is 10 points. */
const ZOOM = 1000;
const CLOSE_UP = 1_000_000;

const person = (name: string, area: string, lon: number, lat = 0): Person => ({
  name,
  origin: { area_id: area, name: area, lat, lon },
  position: 0,
  isOrganizer: name === 'You',
  sharesName: false,
});

const outingWith = (...minutes: number[]): Outing => ({
  ...fiveOutings.outings[0]!,
  trips: minutes.map((value) => ({ to_first_stop: { minutes: value - 5, needs_ferry: false }, total_minutes: value })),
  longest_total_minutes: Math.max(...minutes),
});

const words = (people: Person[], outing: Outing | null, zoom = CLOSE_UP, picked: number | null = null) =>
  personLabels(people, outing, zoom, picked).map(({ who, time }) => (time ? `${who} ${time}` : who));

const tenPeople = matchPeople(tenPeoplePlan.travellers, tenPeopleOutings.origins);

describe('whose time is whose', () => {
  const group = [person('You', 'a', 1), person('Ana', 'b', 2), person('Ben', 'c', 3)];

  test('shows names only until an outing is opened', () => {
    expect(words(group, null)).toEqual(['You', 'Ana', 'Ben']);
  });

  test('gives each person the total travel in their own position', () => {
    expect(words(group, outingWith(15, 62, 35))).toEqual(['You 15', 'Ana 1h 02m', 'Ben 35']);
  });

  test('keeps two people with the same name apart by where they start', () => {
    const labels = personLabels([person('Ana', 'a', 1), person('Ben', 'b', 2), person('Ana', 'c', 3)], outingWith(10, 20, 30), CLOSE_UP, null);

    expect(labels).toMatchObject([
      { who: 'Ana', time: '10', lon: 1 },
      { who: 'Ben', time: '20', lon: 2 },
      { who: 'Ana', time: '30', lon: 3 },
    ]);
  });

  test('two people with the same name in the same area share one label and their one time', () => {
    const people = [person('Ana', 'a', 1), person('Ben', 'b', 2), person('Ana', 'a', 1)];

    expect(words(people, outingWith(25, 40, 25))).toEqual(['Ana + Ana 25', 'Ben 40']);
  });

  test('never picks one of two different times for a shared area', () => {
    const people = [person('Ana', 'a', 1), person('Ana', 'a', 1), person('Ben', 'b', 2)];

    expect(words(people, outingWith(25, 30, 40))).toEqual(['Ana + Ana up to 30', 'Ben 40']);
  });

  test('shows no time instead of a wrong one when a trip is missing', () => {
    expect(words(group, outingWith(15, 20))).toEqual(['You 15', 'Ana 20', 'Ben']);
    expect(words([person('Ana', 'a', 1), person('Ben', 'a', 1)], outingWith(15))).toEqual(['Ana + Ben']);
  });
});

const inOrder = (people: Person[]) => people.map((one, position) => ({ ...one, position }));

test('marks only the picked person, even when somebody else travels as long', () => {
  const people = inOrder([person('You', 'a', 1), person('Ana', 'b', 2), person('Ben', 'c', 3)]);
  const labels = personLabels(people, outingWith(40, 15, 40), CLOSE_UP, 2);

  expect(labels.map(({ isPicked }) => isPicked)).toEqual([false, false, true]);
});

test("a shared label has the face of the first of them in the plan", () => {
  const people = inOrder([person('Ana', 'a', 1), person('Ben', 'b', 3), person('Cai', 'b', 3)]);

  expect(personLabels([...people].reverse(), null, CLOSE_UP, null).map(({ who, face }) => [who, face])).toEqual([
    ['Cai + Ben', 1],
    ['Ana', 0],
  ]);
});

test('says how many people share an area when their names would not fit', () => {
  const people = ['Cristina', 'Maximilian', 'Josh'].map((name) => person(name, 'a', 1));

  expect(words(people, null)).toEqual(['3 people']);
});

describe('areas close together', () => {
  test('merge below 22 points, and stay apart from 22', () => {
    expect(words([person('Ana', 'a', 1), person('Ben', 'b', 1.0215)], null, ZOOM)).toEqual(['2 people']);
    expect(words([person('Ana', 'a', 1), person('Ben', 'b', 1.0225)], null, ZOOM)).toEqual(['Ana', 'Ben']);
  });

  test('merge below 26 points when an outing is opened', () => {
    const people = [person('Ana', 'a', 1), person('Ben', 'b', 1.0255), person('You', 'c', 3)];

    expect(words(people, null, ZOOM)).toEqual(['Ana', 'Ben', 'You']);
    expect(words(people, outingWith(20, 105, 110), ZOOM)).toEqual(['2 people up to 1h 45m', 'You 1h 50m']);
  });

  test('north to south distance counts too, stretched as the map stretches it', () => {
    const people = [person('Ana', 'a', 1, 60), person('Ben', 'b', 1, 60.015)];

    expect(words(people, null, ZOOM)).toEqual(['Ana', 'Ben']); // 15 points at the equator, 30 at 60 degrees north
  });

  test('sit in the middle of the areas they stand for', () => {
    const [label] = personLabels([person('Ana', 'a', 1), person('Ben', 'b', 1.016, 0.01)], null, ZOOM, null);

    expect(label?.lon).toBeCloseTo(1.008, 5);
    expect(label?.lat).toBeCloseTo(0.005, 5);
  });

  test('never merge the picked person, so a tap can pick everyone in turn', () => {
    const people = inOrder([person('Ana', 'a', 1), person('Ben', 'b', 1.001), person('You', 'c', 1.002)]);

    expect(words(people, outingWith(20, 50, 30), ZOOM, 1)).toEqual(['2 people up to 30', 'Ben 50']);
    expect(words(people, outingWith(20, 50, 30), ZOOM, 0)).toEqual(['Ana 20', '2 people up to 50']);
  });

  test('keep merging until no two labels are too close', () => {
    const people = [0, 0.015, 0.03, 0.045].map((lon, index) => person(`P${index}`, `area-${index}`, lon));
    const labels = personLabels(people, null, ZOOM, null);

    for (const [index, { lon }] of labels.entries()) {
      for (const other of labels.slice(index + 1)) expect(Math.abs(lon - other.lon) * ZOOM).toBeGreaterThanOrEqual(22);
    }
  });

  test('have a different key each, so a pin never takes over another', () => {
    const keys = personLabels(tenPeople, null, CLOSE_UP, null).map(({ key }) => key);

    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe('from 7 areas', () => {
  const NAMES = ['You', 'Ana', 'Ben', 'Carlo', 'Cristina', 'Dea', 'Josh'];
  const seven = NAMES.map((name, index) => person(name, `area-${index}`, index));

  test('6 areas still show names', () => {
    expect(words(seven.slice(0, 6), null)).toEqual(NAMES.slice(0, 6));
  });

  test('shows initials except for the organizer, with two letters when they clash', () => {
    expect(words(seven, null)).toEqual(['You', 'A', 'B', 'Ca', 'Cr', 'D', 'J']);
  });

  test("everyone's time stays", () => {
    expect(words(seven, outingWith(10, 20, 30, 40, 50, 60, 62))).toEqual(['You 10', 'A 20', 'B 30', 'Ca 40', 'Cr 50', 'D 1h 00m', 'J 1h 02m']);
  });

  test('counts areas, not people', () => {
    expect(words(tenPeople, null)[0]).toBe('You + Gia + Migs');
  });
});
