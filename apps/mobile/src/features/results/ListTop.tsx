import { StyleSheet, View } from 'react-native';

import { Text } from '../../components';
import { color, space } from '../../theme';
import { travelNoun } from './words';

const WHY_HEIGHT = 44;
const TITLES_HEIGHT = 24;

/** Stays above the list: why number 1 is first, or what the app is doing, then the column titles. */
export function ListTop({ why, detail, stopCount }: { why: string; detail?: string; stopCount: number }) {
  return (
    <>
      <View style={styles.why}>
        <Text variant="support" weight="bold" accessibilityLiveRegion="polite">
          {why}
        </Text>
        {detail ? (
          <Text variant="support" color="inkMuted">
            {detail}
          </Text>
        ) : null}
      </View>
      <View style={styles.titles}>
        <Text variant="label" color="inkMuted" style={styles.title}>
          Tap to see all times
        </Text>
        <Text variant="label" color="inkMuted" style={styles.title}>
          Longest {travelNoun(stopCount)}, without traffic
        </Text>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  why: { minHeight: WHY_HEIGHT, paddingHorizontal: space.lg, paddingBottom: space.xs },
  titles: {
    minHeight: TITLES_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
    paddingHorizontal: space.lg,
    borderBottomWidth: 1,
    borderBottomColor: color.divider,
  },
  title: { flexShrink: 1 },
});
