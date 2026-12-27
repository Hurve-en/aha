import type { Area } from '@aha/api';
import { expect, test } from '@jest/globals';

import { areaLocation, searchAreas } from './areaSearch';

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

test('puts names that start with the search first', () => {
  expect(find('mango')).toEqual(['Mango', 'Lower Mango, Sample City']);
});

test.each([
  ['the city', area('Lower Mango', 'Sample City'), 'Sample City'],
  ['the city and island', area('Sample Shore', 'Lapu-Lapu City', 'Olango'), 'Lapu-Lapu City · Olango'],
  ['only the island, for a town with its own name', area('Poro', 'Poro', 'Poro (Camotes)'), 'Poro (Camotes)'],
  ['the province, for a mainland town with its own name', area('Mango', 'Mango'), 'Cebu province, mainland'],
])('says where an area is: %s', (_what, input, expected) => {
  expect(areaLocation(input)).toBe(expected);
});
