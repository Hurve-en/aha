import { Linking, Pressable, StyleSheet } from 'react-native';

import { color, radius, size, space, type } from '../theme';
import { Text } from './Text';

const COPYRIGHT_URL = 'https://www.openstreetmap.org/copyright';
const EXTRA_TOUCH = (size.minTouch - type.label.lineHeight) / 2;

/** Needed wherever places are listed. `TripMap` already shows it. */
export function Credit() {
  return (
    <Pressable
      accessibilityRole="link"
      hitSlop={EXTRA_TOUCH}
      onPress={() => Linking.openURL(COPYRIGHT_URL)}
      style={styles.credit}
    >
      <Text variant="label" weight="medium" color="inkMuted">
        Shown by area · © OpenStreetMap contributors
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  credit: {
    alignSelf: 'flex-start',
    paddingHorizontal: space.sm,
    borderRadius: radius.tag,
    backgroundColor: color.surface,
  },
});
