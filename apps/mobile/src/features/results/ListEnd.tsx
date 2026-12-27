import { Pressable, StyleSheet, View } from 'react-native';

import { Credit, Text } from '../../components';
import { size, space } from '../../theme';
import { count } from './words';

const MAX_RESULTS = 5;

type ListEndProps = {
  resultCount: number;
  stopCount: number;
  leftOut: number;
  /** Where there is no map to show it. */
  hasCredit: boolean;
  onChangeFilters: () => void;
};

/** Under the last row: why there are no more results, and what the price and times leave out. */
export function ListEnd({ resultCount, stopCount, leftOut, hasCredit, onChangeFilters }: ListEndProps) {
  const isOneStop = stopCount === 1;
  const eachQuickest = resultCount > 1 ? ', each with its quickest outing' : '';

  return (
    <View style={styles.end}>
      {resultCount < MAX_RESULTS ? (
        <Text variant="support" color="inkMuted">
          {isOneStop ? "That's every place that fits." : `That's every starting place that fits${eachQuickest}.`}
        </Text>
      ) : null}
      {leftOut > 0 ? (
        <View style={styles.leftOut}>
          <Text variant="support" color="inkMuted" style={styles.leftOutWords}>
            {count(leftOut, 'place', 'places')} left out, price unknown
          </Text>
          <Pressable accessibilityRole="button" onPress={onChangeFilters} style={styles.link}>
            <Text variant="support" weight="bold" color="green" style={styles.linkText}>
              Change filters
            </Text>
          </Pressable>
        </View>
      ) : null}
      <Text variant="support" color="inkMuted">
        {`Fares and ferries aren't in the price.${isOneStop ? '' : " The trip home isn't counted."}`}
      </Text>
      {hasCredit ? <Credit /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  end: { gap: space.xs, paddingHorizontal: space.lg, paddingVertical: space.md },
  leftOut: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.md },
  leftOutWords: { flexShrink: 1 },
  link: { minHeight: size.minTouch, justifyContent: 'center' },
  linkText: { textDecorationLine: 'underline' },
});
