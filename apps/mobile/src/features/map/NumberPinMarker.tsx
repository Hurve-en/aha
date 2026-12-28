import { StyleSheet, View } from 'react-native';
import { Marker } from 'react-native-maps';

import { Text } from '../../components';
import { color, radius, size } from '../../theme';
import { PIN, type PlacedPin } from './arrange';
import { layerOf, MAX_PIN_TEXT_SCALE, numberPinWidth } from './numberPins';

/** A number near a dot on the exact spot: a square in ink for an outing, round and white for a stop. */
export function NumberPinMarker({ pin }: { pin: PlacedPin }) {
  const { lat, lon, look, text, lowest, offset } = pin;
  const isStop = look === 'stop';
  const move = { transform: [{ translateX: offset.right }, { translateY: offset.down }] };
  return (
    <Marker coordinate={{ latitude: lat, longitude: lon }} zIndex={layerOf('number', lowest)}>
      <View collapsable={false} style={styles.box}>
        <View style={styles.dot} />
        <View testID="number" style={[styles.edge, isStop && styles.round, { width: numberPinWidth(text) + 2 * PIN.ring }, move]}>
          <View style={[styles.number, isStop && [styles.round, styles.stop]]}>
            <Text variant="name" color={isStop ? 'ink' : 'onInk'} numberOfLines={1} maxFontSizeMultiplier={MAX_PIN_TEXT_SCALE}>
              {text}
            </Text>
          </View>
        </View>
      </View>
    </Marker>
  );
}

const WIDEST = numberPinWidth('1, 2, 4, 5');

const styles = StyleSheet.create({
  // Always the same size, with the dot in the middle, because Apple Maps puts the middle of a pin on its spot.
  box: {
    width: 2 * (WIDEST + PIN.farBeside + PIN.ring),
    height: 2 * PIN.farRise + size.pin + 2 * PIN.ring,
    alignItems: 'center',
    justifyContent: 'center',
  },
  edge: {
    height: size.pin + 2 * PIN.ring,
    padding: PIN.ring,
    borderRadius: radius.badge + PIN.ring,
    backgroundColor: color.ground,
  },
  number: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: radius.badge, backgroundColor: color.ink },
  round: { borderRadius: radius.full },
  stop: { borderWidth: 2.5, borderColor: color.ink, backgroundColor: color.ground },
  dot: {
    position: 'absolute',
    width: PIN.dot + 2 * PIN.ring,
    height: PIN.dot + 2 * PIN.ring,
    borderRadius: radius.full,
    borderWidth: PIN.ring,
    borderColor: color.ground,
    backgroundColor: color.ink,
  },
});
