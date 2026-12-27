import type { Origin, SuggestedPlace } from '@aha/api';
import { StyleSheet, View } from 'react-native';

import { Credit } from '../../components';
import { color, space } from '../../theme';

export type MapPerson = { name: string; origin: Origin };

export type TripMapProps = {
  /** In the same order as each place's `trips`. */
  people: MapPerson[];
  /** Fairest first. A pin's number is its position, starting at 1. */
  places: SuggestedPlace[];
  chosenPlaceId: string | null;
  /** Height in points that the evidence covers at the bottom, or 0. Pins must fit above it. */
  coveredBottom: number;
};

/** Fills the space it is given. M5 adds the map and pins. */
export function TripMap(_props: TripMapProps) {
  return (
    <View style={styles.map}>
      <Credit />
    </View>
  );
}

const styles = StyleSheet.create({
  map: { flex: 1, padding: space.sm, backgroundColor: color.mapSea },
});
