import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '../../components';
import { color, size, space } from '../../theme';
import { count } from './words';

const TWO_LINES = 64;

type LeftOutStripProps = { leftOut: number; isShort: boolean; onChangeFilters: () => void };

export function LeftOutStrip({ leftOut, isShort, onChangeFilters }: LeftOutStripProps) {
  const why = count(
    leftOut,
    "more was left out because we don't know its price.",
    "more were left out because we don't know their price.",
  );

  return (
    <View style={[styles.strip, !isShort && styles.tall]}>
      <Text variant="support" color="inkMuted" style={styles.why}>
        {isShort ? `${leftOut} more left out, price unknown` : why}
      </Text>
      <Pressable accessibilityRole="button" onPress={onChangeFilters} style={styles.link}>
        <Text variant="support" weight="bold" color="green" style={styles.linkText}>
          Change filters
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  strip: {
    minHeight: size.minTouch,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    backgroundColor: color.surfaceMuted,
  },
  tall: { minHeight: TWO_LINES },
  why: { flex: 1 },
  link: { minHeight: size.minTouch, justifyContent: 'center' },
  linkText: { textDecorationLine: 'underline' },
});
