import { StyleSheet } from 'react-native';

import { size } from '../theme';
import type { ButtonProps } from './Button';
import { PressScale } from './PressScale';
import { Text } from './Text';

export type LinkProps = Pick<ButtonProps, 'label' | 'onPress' | 'accessibilityLabel'>;

/** An underlined button for the less important ways on. */
export function Link({ label, onPress, accessibilityLabel = label }: LinkProps) {
  return (
    <PressScale
      fades
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={styles.link}
    >
      <Text variant="support" weight="bold" style={styles.label}>
        {label}
      </Text>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  link: { minHeight: size.minTouch, justifyContent: 'center' },
  label: { textDecorationLine: 'underline' },
});
