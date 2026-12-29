import { StyleSheet, View } from 'react-native';

import { Credit, Link, Text } from '../../components';
import { space } from '../../theme';
import { count } from './words';

const MAX_RESULTS = 5;

type ListEndProps = {
  resultCount: number;
  stopCount: number;
  leftOut: number;
  isForAnything?: boolean;
  /** Where there is no map to show it. */
  hasCredit: boolean;
  /** Left out for a saved plan, which can't be changed. */
  onChangeChoice?: () => void;
};

/** Under the last card: why there are no more results, and what the price and times leave out. */
export function ListEnd({ resultCount, stopCount, leftOut, isForAnything, hasCredit, onChangeChoice }: ListEndProps) {
  const isOneStop = stopCount === 1;
  const everyPlace = isForAnything ? "The fairest place of each kind." : "That's every place that fits.";

  return (
    <View style={styles.end}>
      {resultCount > 1 && resultCount < MAX_RESULTS ? (
        <Text variant="support" color="inkMuted">
          {isOneStop ? everyPlace : 'Quickest outing from each starting place that fits.'}
        </Text>
      ) : null}
      {leftOut > 0 ? (
        <View style={styles.leftOut}>
          <Text variant="support" color="inkMuted" style={styles.leftOutWords}>
            {count(leftOut, 'place', 'places')} left out, price unknown
          </Text>
          {onChangeChoice ? <Link label="Change what to do" onPress={onChangeChoice} /> : null}
        </View>
      ) : null}
      <Text variant="support" color="inkMuted">
        {isOneStop ? 'Fares and ferries not included.' : "Fares, ferries and the trip home aren't counted."}
      </Text>
      {hasCredit ? <Credit /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  end: { gap: space.xs, paddingHorizontal: space.sm, paddingVertical: space.sm },
  leftOut: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.md },
  leftOutWords: { flexShrink: 1 },
});
