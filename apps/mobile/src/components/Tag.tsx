import { StyleSheet, View } from 'react-native';

import { color, radius, space } from '../theme';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export type TagProps = {
  text: string;
  icon?: IconName;
  /** White for warnings, ink for "Fairest", "Fairest left" and "Final". */
  look?: 'white' | 'ink';
};

export function Tag({ text, icon, look = 'white' }: TagProps) {
  const textColor = look === 'ink' ? 'onInk' : 'ink';
  return (
    <View style={[styles.tag, look === 'ink' && styles.ink]}>
      {icon ? <Icon name={icon} color={textColor} small /> : null}
      <Text variant="label" color={textColor} style={styles.text}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: 11,
    paddingVertical: space.xs,
    borderRadius: radius.full,
    backgroundColor: color.ground,
  },
  ink: { backgroundColor: color.ink },
  text: { flexShrink: 1 },
});
