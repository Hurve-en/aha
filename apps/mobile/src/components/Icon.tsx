import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';

import { color as colors, size, type Color } from '../theme';

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

/** Hidden from VoiceOver, so the text beside it or the button's label must say the same. */
export function Icon({ name, color = 'ink', small = false }: { name: IconName; color?: Color; small?: boolean }) {
  return (
    <MaterialCommunityIcons
      name={name}
      size={small ? size.iconSmall : size.icon}
      color={colors[color]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}
