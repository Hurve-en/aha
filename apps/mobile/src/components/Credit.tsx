import { Alert, Linking, Pressable, StyleSheet } from 'react-native';

import { size, type } from '../theme';
import { Text } from './Text';

const COPYRIGHT_URL = 'https://www.openstreetmap.org/copyright';
const EXTRA_TOUCH = (size.minTouch - 2 * type.label.lineHeight) / 2;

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
      accessibilityLabel="Shown by area · © OpenStreetMap contributors"
      hitSlop={EXTRA_TOUCH}
      onPress={openCopyrightPage}
      style={styles.credit}
    >
      <Text variant="label" weight="medium">
        {'Shown by area\n© OpenStreetMap contributors'}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  credit: { alignSelf: 'flex-start' },
});
