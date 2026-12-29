import { StyleSheet } from 'react-native';

import { color, radius, size, type Color } from '../theme';
import { Icon, type IconName } from './Icon';
import { PressScale } from './PressScale';

export type IconButtonProps = {
  icon: IconName;
  label: string;
  onPress: () => void;
  /** `ground` on a colour or a map, `paper` on a white screen, `ink` to close an opened outing. */
  background?: Extract<Color, 'ground' | 'paper' | 'ink'>;
  /** For a button on a map. */
  small?: boolean;
};

export function IconButton({ icon, label, onPress, background = 'paper', small = false }: IconButtonProps) {
  return (
    <PressScale
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.button, small && styles.small, { backgroundColor: color[background] }]}
    >
      <Icon name={icon} color={background === 'ink' ? 'onInk' : 'ink'} />
    </PressScale>
  );
}

const styles = StyleSheet.create({
  button: {
    width: size.iconButton,
    height: size.iconButton,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  small: { width: size.minTouch, height: size.minTouch },
});
