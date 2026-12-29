import type { Area } from '@aha/api';
import { expect, test } from '@jest/globals';

import { areaLocation, areaTitle, searchAreas } from './areaSearch';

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

const find = (query: string) => searchAreas(areas, query).map(({ name }) => name);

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
const findInCebu = (query: string) => searchAreas(cebu, query).map(({ name }) => name);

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
    'mango',
  );

  expect(found.map(({ name }) => name)).toEqual(['Mango', 'Mango Hill', 'Lower Mango', 'Pier', 'Shore', 'Upper Tamango']);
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
