import { expect, test } from '@jest/globals';


import { copyTitle } from './words';

test.each([
  ['Friday barkada', ['anything'], 'Friday barkada (copy)'],
  ['Mall, then cafe', ['mall', 'cafe'], 'Mall, then cafe (copy)'],
  ['Mall, then cafe', ['anything'], 'Anything'],
  ['Mall, then cafe (copy)', ['games'], 'Games'],
] as const)('a copy of "%s", now for %j, is called "%s"', (title, stops, expected) => {
  expect(copyTitle({ title, stops: ['mall', 'cafe'] }, [...stops])).toBe(expected);
});
