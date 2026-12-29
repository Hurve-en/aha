import type { TextStyle } from 'react-native';

import tokens from '../../../design/tokens.json';

export const { color, map, radius, size, space } = tokens;

export type Color = keyof typeof color;

export const font = { medium: tokens.font.medium, bold: tokens.font.bold };

export type TextVariant = keyof typeof tokens.type;

type TextToken = { size: number; line: number; weight: number; tracking?: number; maxScale?: number; tabular?: boolean };

const textTokens: Record<TextVariant, TextToken> = tokens.type;

const textStyle = ({ size: fontSize, line: lineHeight, weight, tracking = 0, tabular }: TextToken) =>
  ({
    fontFamily: weight === 700 ? font.bold : font.medium,
    fontSize,
    lineHeight,
    // Always set, or small units inside big digits would take over the digits' tight spacing.
    letterSpacing: tracking,
    ...(tabular && { fontVariant: ['tabular-nums'] }),
  }) satisfies TextStyle;

const forEachVariant = <Value>(read: (token: TextToken) => Value) =>
  Object.fromEntries(Object.entries(textTokens).map(([name, token]) => [name, read(token)])) as Record<TextVariant, Value>;

export const type = forEachVariant(textStyle);

/** How far each text style grows with the phone's text size. Without a number, there is no limit. */
export const maxScale = forEachVariant((token) => token.maxScale);

/** For a helper line or a reason above a button. Any bigger, and on a small phone it takes the room of what it helps with. */
export const HELPER_MAX_SCALE = 2;

const [x1, y1, x2, y2] = tokens.motion.easeOut as [number, number, number, number];
export const motion = { ...tokens.motion, easeOut: [x1, y1, x2, y2] as const };
