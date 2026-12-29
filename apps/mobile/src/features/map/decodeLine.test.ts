import { expect, test } from '@jest/globals';

import { decodeLine } from './decodeLine';

test('reads an encoded line with 4 decimals', () => {
  // A real answer: from an area to a cafe about 500 metres away.
  expect(decodeLine('{whEg{rjACAh@wA')).toEqual([
    { latitude: 10.331, longitude: 123.898 },
    { latitude: 10.3312, longitude: 123.8981 },
    { latitude: 10.3291, longitude: 123.9025 },
  ]);
});

test.each([
  ['nothing', ''],
  ['one point', '{whEg{rjA'],
  ['a line that stops inside a number', '{whEg{rjACAh'],
  ['a latitude without a longitude', '{whEg{rjAC'],
  ['a character that is never in a line', '{whEg{rjA C'],
  ['a number that never ends', `{whEg{rjA${'~'.repeat(12)}`],
  ['a line with 5 decimals', '_p~iF~ps|U_ulLnnqC_mqNvxq`@'],
  ['a line that leaves Cebu', '{whEg{rjA_ibE?'],
])('%s is no line', (_, text) => {
  expect(decodeLine(text)).toBeNull();
});
