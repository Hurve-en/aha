import type { Outing } from '@aha/api';
import { StyleSheet, View } from 'react-native';

import { Credit, IconButton } from '../../components';
import type { Person } from '../../outing';
import { color } from '../../theme';

export type OutingMapProps = {
  /** From `matchPeople`, in the order of the plan. */
  people: Person[];
  /** Best first. A square pin's number is its position, starting at 1. */
  outings: Outing[];
  /** The id of the chosen outing's first stop, which is different in every outing. */
  chosenId: string | null;
  /** The bigger map shows everyone's time, the small one only the longest. */
  isBig: boolean;
  onToggleSize: () => void;
};

/** Fills the space it is given, down to the screen's edge. Nothing covers it. E5 adds the map and pins. */
export function OutingMap({ isBig, onToggleSize }: OutingMapProps) {
  return (
    <View style={styles.map}>
      <Credit />
      <IconButton
        icon={isBig ? 'arrow-collapse' : 'arrow-expand'}
        label={isBig ? 'Back to the list' : 'Show a bigger map'}
        onPress={onToggleSize}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  map: { flex: 1, flexDirection: 'row', justifyContent: 'space-between', backgroundColor: color.mapSea },
});
