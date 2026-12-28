import { StyleSheet, View } from 'react-native';

import { color, radius, size } from '../theme';
import { Text } from './Text';

const MAX_SCALE = 1.6;

/** An outing's place in the list, in the same shape as its map pin. */
export function NumberBadge({ number }: { number: number }) {
  return (
    <View style={styles.badge}>
      <Text variant="name" color="onInk" maxFontSizeMultiplier={MAX_SCALE}>
        {number}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    minWidth: size.badge,
    minHeight: size.badge,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.badge,
    backgroundColor: color.ink,
  },
});
