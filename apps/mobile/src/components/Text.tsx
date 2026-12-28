import { Text as NativeText, type TextProps as NativeTextProps } from 'react-native';

import { color as colors, font, maxScale, type, type Color, type TextVariant } from '../theme';

export type TextProps = NativeTextProps & {
  variant?: TextVariant;
  color?: Color;
  /** Only where the design system names a second weight, such as `support` in bold for a price. */
  weight?: keyof typeof font;
};

/** All text in the app. It grows with the phone's text size, up to the limit of its variant. */
export function Text({ variant = 'body', color = 'ink', weight, style, ...props }: TextProps) {
  return (
    <NativeText
      maxFontSizeMultiplier={maxScale[variant]}
      {...props}
      style={[type[variant], { color: colors[color] }, weight && { fontFamily: font[weight] }, style]}
    />
  );
}
