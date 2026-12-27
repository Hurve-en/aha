import { expect, test } from '@jest/globals';

import { fiveOutings, fivePlaces } from '../../fixtures';
import { layerOf, numberPins, numberWords } from './numberPins';

const FAR_OUT = 200;
const CLOSE_UP = 100_000;
const [first] = fiveOutings.outings;
const says = (pins: ReturnType<typeof numberPins>) => pins.map(({ text, look }) => `${look} ${text}`);

test.each([
  [[1], '1'],
  [[1, 2], '1, 2'],
  [[1, 3], '1, 3'],
  [[1, 2, 3], '1–3'],
  [[1, 2, 3, 5], '1–3, 5'],
])('writes %j as "%s"', (numbers, words) => {
  expect(numberWords(numbers)).toBe(words);
});

test('nothing chosen: one square for each outing, where it starts', () => {
  const pins = numberPins(fiveOutings.outings, null, CLOSE_UP);

  expect(says(pins)).toEqual(['result 1', 'result 2', 'result 3', 'result 4', 'result 5']);
  expect(pins.map(({ lat, lon }) => [lat, lon])).toEqual(fiveOutings.outings.map(({ stops }) => [stops[0]?.lat, stops[0]?.lon]));
});

test('results that nearly touch share a pin on the lowest number, and separate closer in', () => {
  const pins = numberPins(fiveOutings.outings, null, 1000);

  expect(says(pins)).toEqual(['result 1–3', 'result 4', 'result 5']);
  expect(pins[0]).toMatchObject({ lat: first!.stops[0]!.lat, lon: first!.stops[0]!.lon });
  expect(says(numberPins(fiveOutings.outings, null, FAR_OUT))).toEqual(['result 1–5']);
});

test('several stops chosen: only its stops, in the order they are visited', () => {
  const pins = numberPins(fiveOutings.outings, first!, CLOSE_UP);

  expect(says(pins)).toEqual(['stop 1', 'stop 2', 'stop 3']);
  expect(pins.map(({ lat, lon }) => [lat, lon])).toEqual(first!.stops.map(({ lat, lon }) => [lat, lon]));
});

test('stops in the same place share a pin at every zoom', () => {
  const [mall, cafe, games] = first!.stops;
  const inTheMall = { ...first!, stops: [mall!, cafe!, { ...games!, lat: mall!.lat, lon: mall!.lon }] };

  expect(says(numberPins([inTheMall], inTheMall, CLOSE_UP))).toEqual(['stop 1, 3', 'stop 2']);
  expect(says(numberPins([inTheMall], inTheMall, FAR_OUT))).toEqual(['stop 1–3']);
});

test('one stop chosen: only that result stays, with its own number', () => {
  expect(says(numberPins(fivePlaces.outings, fivePlaces.outings[2]!, FAR_OUT))).toEqual(['chosen 3']);
});

test('numbers are above people, the lowest on top, and the longest trip is above the other labels', () => {
  const fromTheTop = [layerOf('number', 1), layerOf('number', 5), layerOf('longest', 0), layerOf('longest', 9), layerOf('person', 0), layerOf('person', 9)];

  expect(fromTheTop).toEqual([...fromTheTop].sort((a, b) => b - a));
  expect(new Set(fromTheTop).size).toBe(fromTheTop.length);
});
