import { expect, test } from '@jest/globals';

import { pinLayer } from './pins';

test('no two pins share a layer, so the same search always looks the same', () => {
  const topFirst = [
    pinLayer('chosen', 2),
    ...[0, 9].map((index) => pinLayer('longest', index)),
    ...[0, 1, 2].map((index) => pinLayer('normal', index)),
    ...[0, 1, 9].map((index) => pinLayer('person', index)),
    ...[0, 1, 2].map((index) => pinLayer('other', index)),
  ];

  expect(topFirst).toEqual([...new Set(topFirst)].sort((a, b) => b - a));
});
