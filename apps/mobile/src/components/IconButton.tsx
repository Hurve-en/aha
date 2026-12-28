import { Pressable, StyleSheet } from 'react-native';

import { size } from '../theme';
import { Icon, type IconName } from './Icon';

export type IconButtonProps = { icon: IconName; label: string; onPress: () => void };

export function IconButton({ icon, label, onPress }: IconButtonProps) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.button}>
      {({ pressed }) => <Icon name={icon} color={pressed ? 'inkMuted' : 'ink'} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: size.iconButton, height: size.iconButton, alignItems: 'center', justifyContent: 'center' },
});
