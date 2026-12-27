import { Text as NativeText, type TextProps as NativeTextProps } from 'react-native';

import { color as colors, font, type, type Color } from '../theme';

export type TextProps = NativeTextProps & {
  variant?: keyof typeof type;
  color?: Color;
  /** Only where the design system names a second weight, such as a chip or the line under a screen title. */
  weight?: keyof typeof font;
};

const MAX_BIG_NUMBER_SCALE = 1.4;

/** All text in the app. It grows with the phone's text size. */
export function Text({ variant = 'body', color = 'ink', weight, style, ...props }: TextProps) {
  const isBig = variant === 'bigNumber' || variant === 'bigUnit';
  return (
    <NativeText
      maxFontSizeMultiplier={isBig ? MAX_BIG_NUMBER_SCALE : undefined}
      {...props}
      style={[type[variant], { color: colors[color] }, weight && { fontFamily: font[weight] }, style]}
    />
  );
}
