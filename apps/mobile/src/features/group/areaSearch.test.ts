import type { Area } from '@aha/api';
import { expect, test } from '@jest/globals';

import everyArea from '../../../../../data/areas.json';
import { areaLocation, areaTitle, searchAreas, suggestionLocation, suggestionTitle } from './areaSearch';
import { LANDMARKS, type Landmark } from './landmarks';

const area = (name: string, municipality: string, island: string | null = null): Area => ({
  id: name,
  name,
  municipality,
  island,
  lat: 10,
  lon: 123,
});

const areas = [
  area('Lower Mango, Sample City', 'Sample City'),
  area('Mango', 'Mango'),
  area('Sample Pier', 'Poro', 'Poro (Camotes)'),
  area('Sample Shore', 'Lapu-Lapu City', 'Olango'),
  area('Santo Niño', 'Sample City'),
];

const find = (query: string) => searchAreas(areas, [], query).map(({ area }) => area.name);

test.each([
  ['the name', 'pier', ['Sample Pier']],
  ['the city or town', 'lapu-lapu', ['Sample Shore']],
  ['an island', 'Olango', ['Sample Shore']],
  ['an island group', 'camotes', ['Sample Pier']],
  ['no accent', 'nino', ['Santo Niño']],
  ['an accent', 'NIÑO', ['Santo Niño']],
  ['an accent typed as two characters', 'nin\u0303o', ['Santo Niño']],
  ['a hyphen left out', 'lapu lapu', ['Sample Shore']],
  ['words from different parts', 'shore olango', ['Sample Shore']],
  ['extra spaces', '  santo   nino ', ['Santo Niño']],
  ['part of a word', 'sto', []],
  ['something unknown', 'zzz', []],
  ['only symbols', '???', []],
])('finds areas by %s', (_what, query, expected) => {
  expect(find(query)).toEqual(expected);
});

const cebu = [
  area('Alang-alang', 'Mandaue City'),
  area('Banilad, Mandaue City', 'Mandaue City'),
  area('Banilad, Cebu City', 'Cebu City'),
  area('Lahug', 'Cebu City'),
  area('San Jose', 'Cebu City'),
  area('Suba', 'Cebu City'),
  area('Guba', 'Cebu City'),
];
const findInCebu = (query: string) => searchAreas(cebu, [], query).map(({ area }) => area.name);

test('lists the best match first, and ties by name', () => {
  const found = searchAreas(
    [
      area('Upper Tamango', 'Sample City'),
      area('Pier', 'Mango Town'),
      area('Shore', 'Sample City', 'Mango Island'),
      area('Lower Mango', 'Sample City'),
      area('Mango Hill', 'Sample City'),
      area('Mango', 'Mango'),
    ],
    [],
    'mango',
  );

  expect(found.map(({ area }) => area.name)).toEqual(['Mango', 'Mango Hill', 'Lower Mango', 'Pier', 'Shore', 'Upper Tamango']);
});

test('a city written after the name counts as the city, not as a part of the name', () => {
  expect(findInCebu('mandaue')).toEqual(['Alang-alang', 'Banilad, Mandaue City']);
  expect(findInCebu('banilad mandaue')).toEqual(['Banilad, Mandaue City']);
});

test.each([
  ['two letters swapped', 'Lahgu', ['Lahug']],
  ['a missing letter', 'lhug', ['Lahug']],
  ['a wrong letter', 'lohug', ['Lahug']],
  ['an extra letter', 'lahhug', ['Lahug']],
  ['a mistake before the whole name is typed', 'banel', ['Banilad, Cebu City', 'Banilad, Mandaue City']],
  ['a mistake in a later word', 'jise', ['San Jose']],
  ['a city spelled by its sound', 'mandawe', ['Alang-alang', 'Banilad, Mandaue City']],
  ['a city spelled by its sound, with a missing letter', 'Mandwe', ['Alang-alang', 'Banilad, Mandaue City']],
  ['two mistakes', 'lohgu', []],
  ['fewer than 4 letters', 'lhg', []],
])('finds a near miss: %s', (_what, query, expected) => {
  expect(findInCebu(query)).toEqual(expected);
});

test('leaves out near misses when something really matches', () => {
  expect(findInCebu('suba')).toEqual(['Suba']);
});

test("an area's title leaves out the city under it", () => {
  expect(areaTitle(area('Banilad, Mandaue City', 'Mandaue City'))).toBe('Banilad');
  expect(areaTitle(area('Naga City', 'Naga City'))).toBe('Naga City');
});

test.each([
  ['the city', area('Lower Mango', 'Sample City'), 'Sample City'],
  ['the city and island', area('Sample Shore', 'Lapu-Lapu City', 'Olango'), 'Lapu-Lapu City · Olango'],
  ['only the island, for a town with its own name', area('Poro', 'Poro', 'Poro (Camotes)'), 'Poro (Camotes)'],
  ['the province, for a mainland town with its own name', area('Mango', 'Mango'), 'Cebu province, mainland'],
])('says where an area is: %s', (_what, input, expected) => {
  expect(areaLocation(input)).toBe(expected);
});

const landmarks: Landmark[] = [
  { name: 'Mango Mall', otherNames: ['Old Fruit Mall'], areaIds: ['Sample Pier'] },
  { name: 'Shore Street', areaIds: ['Sample Shore', 'Santo Niño'] },
  { name: 'Lost Market', areaIds: ['Not loaded'] },
];
const findWithLandmarks = (query: string) =>
  searchAreas(areas, landmarks, query).map((found) => `${suggestionTitle(found)} > ${suggestionLocation(found)}`);

test.each([
  ['its name', 'mango mall', ['Mango Mall > Sample Pier, Poro']],
  ['another name', 'old fruit', ['Mango Mall > Sample Pier, Poro']],
  ['a near miss', 'mnago mall', ['Mango Mall > Sample Pier, Poro']],
  ['its name, once for each of its areas', 'street', [
    'Shore Street > Sample Shore, Lapu-Lapu City',
    'Shore Street > Santo Niño, Sample City',
  ]],
  ['its name, unless its area is not loaded', 'lost market', []],
])('finds a landmark by %s', (_what, query, expected) => {
  expect(findWithLandmarks(query)).toEqual(expected);
});

test('an area comes before a landmark that matches as well', () => {
  expect(findWithLandmarks('mango')).toEqual([
    'Mango > Cebu province, mainland',
    'Mango Mall > Sample Pier, Poro',
    'Lower Mango > Sample City',
  ]);
});

test("a landmark in a town says the town's name once", () => {
  const town = area('Mango', 'Mango');
  expect(suggestionLocation({ area: town, landmark: 'Mango Mall' })).toBe('Mango');
});

test('every landmark is listed once and leads to areas we have', () => {
  const knownIds = everyArea.map(({ id }) => id);
  const names = LANDMARKS.flatMap(({ name, otherNames = [] }) => [name, ...otherNames]).map((name) => name.toLowerCase());

  expect(LANDMARKS.flatMap(({ areaIds }) => areaIds).filter((id) => !knownIds.includes(id))).toEqual([]);
  expect(LANDMARKS.filter(({ areaIds }) => areaIds.length === 0)).toEqual([]);
  expect(new Set(names).size).toBe(names.length);
});
