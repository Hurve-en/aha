import { expect, test } from '@jest/globals';

import tokens from '../../../design/tokens.json';
import { color, font, maxScale, type, type Color, type TextVariant } from './theme';

test.each(Object.keys(tokens.type) as TextVariant[])('%s has the size, weight, spacing and limit of its token', (variant) => {
  const token: { size: number; line: number; weight: number; tracking?: number; maxScale?: number; tabular?: boolean } =
    tokens.type[variant];

  expect(type[variant]).toEqual({
    fontFamily: token.weight === 700 ? font.bold : font.medium,
    fontSize: token.size,
    lineHeight: token.line,
    letterSpacing: token.tracking ?? 0,
    fontVariant: token.tabular ? ['tabular-nums'] : undefined,
  });
  expect(maxScale[variant]).toBe(token.maxScale);
});

const KINDS: Color[] = ['mall', 'restaurant', 'cafe', 'games', 'beach', 'attraction'];

test.each<[Color, Color[], number]>([
  ['ink', ['ground', 'paper', 'lilac', ...KINDS], 4.5],
  ['inkMuted', ['ground', 'paper', 'off'], 4.5],
  ['onInk', ['ink', 'inkPressed', 'danger'], 4.5],
  ['danger', ['ground', 'dangerTint'], 4.5],
  ['outline', ['ground'], 3],
])('%s can be read on %j', (text, backgrounds, target) => {
  for (const background of backgrounds) {
    expect(contrast(color[text], color[background])).toBeGreaterThanOrEqual(target);
  }
});

/** The WCAG contrast ratio. */
function contrast(a: string, b: string): number {
  const [light = 0, dark = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

function luminance(hex: string): number {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}
