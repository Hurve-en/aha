import type { SuggestedPlace } from '@aha/api';
import { StyleSheet, View } from 'react-native';
import { Marker } from 'react-native-maps';

import { Text } from '../../components';
import { color, radius, size } from '../../theme';
import { MAX_PIN_TEXT_SCALE, PIN_LAYER } from './pins';

type PlacePinProps = {
  place: SuggestedPlace;
  number: number;
  /** `other` means another place is chosen. */
  look: 'normal' | 'chosen' | 'other';
};

const RING = 2;
const DOT = 10;
const SQUARE = size.placePin + 2 * RING;

/** A numbered square standing on a dot, which marks the exact spot. */
export function PlacePin({ place, number, look }: PlacePinProps) {
  const fill = { backgroundColor: FILL[look] };
  const isSmall = look === 'other';
  return (
    <Marker coordinate={{ latitude: place.lat, longitude: place.lon }} zIndex={PIN_LAYER[look]}>
      <View collapsable={false} style={styles.box}>
        <View style={styles.aboveDot}>
          <View style={[styles.square, isSmall && styles.small, fill]}>
            <Text
              variant={isSmall ? 'label' : 'pinNumber'}
              color="onGreen"
              maxFontSizeMultiplier={MAX_PIN_TEXT_SCALE}
            >
              {number}
            </Text>
          </View>
        </View>
        <View style={[styles.dot, fill]} />
      </View>
    </Marker>
  );
}

const FILL = { normal: color.ink, chosen: color.green, other: color.inkMuted } as const;

const styles = StyleSheet.create({
  // Always the same size, with the dot in the middle, because Apple Maps puts the middle of a pin on its spot.
  box: { width: SQUARE, height: 2 * SQUARE + DOT, alignItems: 'center' },
  aboveDot: { height: SQUARE, justifyContent: 'flex-end' },
  square: {
    width: SQUARE,
    height: SQUARE,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.small + RING,
    borderWidth: RING,
    borderColor: color.surface,
  },
  small: { width: size.placePinSmall + 2 * RING, height: size.placePinSmall + 2 * RING },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, borderWidth: 1.5, borderColor: color.surface },
});
