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
  const eachQuickest = resultCount > 1 ? ', each with its quickest outing' : '';

  const everyPlace = isForAnything ? "That's the fairest place of each kind that fits." : "That's every place that fits.";

  return (
    <View style={styles.end}>
      {resultCount < MAX_RESULTS ? (
        <Text variant="support" color="inkMuted">
          {isOneStop ? everyPlace : `That's every starting place that fits${eachQuickest}.`}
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
        {`Fares and ferries aren't in the price.${isOneStop ? '' : " The trip home isn't counted."}`}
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
