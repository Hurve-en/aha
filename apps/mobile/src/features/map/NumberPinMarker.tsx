import { StyleSheet, View } from 'react-native';
import { Marker } from 'react-native-maps';

import { Text } from '../../components';
import { color, radius } from '../../theme';
import { layerOf, MAX_PIN_TEXT_SCALE, NUMBER_PIN, numberPinWidth, type NumberPin } from './numberPins';

const { edge: EDGE, dot: DOT, above: ABOVE, height: HEIGHT } = NUMBER_PIN;

/** A number standing on a dot: square for a result, round for a stop. */
export function NumberPinMarker({ pin }: { pin: NumberPin }) {
  const { lat, lon, look, text, lowest } = pin;
  const fill = { backgroundColor: look === 'result' ? color.ink : color.green };
  return (
    <Marker coordinate={{ latitude: lat, longitude: lon }} zIndex={layerOf('number', lowest)}>
      <View collapsable={false} style={styles.box}>
        <View style={[styles.number, look === 'stop' && styles.round, { width: numberPinWidth(text) }, fill]}>
          <Text variant="pinNumber" color="onGreen" numberOfLines={1} maxFontSizeMultiplier={MAX_PIN_TEXT_SCALE}>
            {text}
          </Text>
        </View>
        <View style={[styles.dot, fill]} />
      </View>
    </Marker>
  );
}

const styles = StyleSheet.create({
  // Always the same size, with the dot in the middle, because Apple Maps puts the middle of a pin on its spot.
  box: { width: numberPinWidth('1, 2, 4, 5'), height: 2 * (ABOVE + HEIGHT), alignItems: 'center' },
  number: {
    height: HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.small + EDGE,
    borderWidth: EDGE,
    borderColor: color.surface,
  },
  round: { borderRadius: HEIGHT / 2 },
  dot: {
    position: 'absolute',
    top: ABOVE + HEIGHT - DOT / 2,
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    borderWidth: 1.5,
    borderColor: color.surface,
  },
});
