import { expect, test } from '@jest/globals';

import tokens from '../../../design/tokens.json';
import { color, map, motion, radius, size, space, type } from './theme';

test('matches design/tokens.json', () => {
  expect({ color, map, motion, radius, size, space }).toEqual({
    color: tokens.color,
    map: tokens.map,
    motion: tokens.motion,
    radius: tokens.radius,
    size: tokens.size,
    space: tokens.space,
  });
  expect(type).toEqual(
    Object.fromEntries(
      Object.entries(tokens.type).map(([name, token]) => [
        name,
        {
          fontFamily: token.weight === 700 ? tokens.font.bold : tokens.font.medium,
          fontSize: token.size,
          lineHeight: token.line,
          ...('tabular' in token && { fontVariant: ['tabular-nums'] }),
        },
      ]),
    ),
  );
});
