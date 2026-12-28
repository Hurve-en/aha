import type { TextStyle } from 'react-native';

import tokens from '../../../design/tokens.json';

export const { color, map, radius, size, space } = tokens;

export type Color = keyof typeof color;

export const font = { medium: 'PlusJakartaSans_500Medium', bold: 'PlusJakartaSans_700Bold' };

export type TextVariant = keyof typeof tokens.type;

type TextToken = { size: number; line: number; weight: number; tracking?: number; maxScale?: number; tabular?: boolean };

const textTokens: Record<TextVariant, TextToken> = tokens.type;

const textStyle = ({ size: fontSize, line: lineHeight, weight, tracking, tabular }: TextToken) =>
  ({
    fontFamily: weight === 700 ? font.bold : font.medium,
    fontSize,
    lineHeight,
    ...(tracking !== undefined && { letterSpacing: tracking }),
    ...(tabular && { fontVariant: ['tabular-nums'] }),
  }) satisfies TextStyle;

const forEachVariant = <Value>(read: (token: TextToken) => Value) =>
  Object.fromEntries(Object.entries(textTokens).map(([name, token]) => [name, read(token)])) as Record<TextVariant, Value>;

export const type = forEachVariant(textStyle);

/** How far each text style grows with the phone's text size. Without a number, there is no limit. */
export const maxScale = forEachVariant((token) => token.maxScale);

const [x1, y1, x2, y2] = tokens.motion.easeOut as [number, number, number, number];
export const motion = { ...tokens.motion, easeOut: [x1, y1, x2, y2] as const };
