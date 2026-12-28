import { Alert, Linking, Pressable, StyleSheet } from 'react-native';

import { color, radius, size, space, type } from '../theme';
import { Text } from './Text';

const COPYRIGHT_URL = 'https://www.openstreetmap.org/copyright';
const EXTRA_TOUCH = (size.minTouch - type.label.lineHeight) / 2;
/** More below than above, because the map's edge cuts off the touch area above the line. */
const TOUCH_AREA = { top: EXTRA_TOUCH, bottom: 2 * EXTRA_TOUCH, left: EXTRA_TOUCH, right: EXTRA_TOUCH };

function openCopyrightPage() {
  Linking.openURL(COPYRIGHT_URL).catch(() =>
    Alert.alert("Couldn't open the page", 'You can find it at openstreetmap.org/copyright.'),
  );
}

/** Needed wherever places are listed. `OutingMap` already shows it. */
export function Credit() {
  return (
    <Pressable
      accessibilityRole="link"
      hitSlop={TOUCH_AREA}
      onPress={openCopyrightPage}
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
    borderRadius: radius.badge,
    backgroundColor: color.ground,
  },
});
