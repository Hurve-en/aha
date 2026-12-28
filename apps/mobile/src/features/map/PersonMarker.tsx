import { StyleSheet, View, type ViewStyle } from 'react-native';
import { Marker } from 'react-native-maps';

import { Face, Text } from '../../components';
import { color } from '../../theme';
import { NAME, type PlacedLabel } from './arrange';
import { layerOf, MAX_PIN_TEXT_SCALE } from './numberPins';

/** A face with a name beside it. It means "around here", not an address. */
export function PersonMarker({ label, index, faceSize }: { label: PlacedLabel; index: number; faceSize: number }) {
  const { lat, lon, face, who, time, isLongest, side } = label;
  const isFilled = isLongest && time !== null;
  const reach = faceSize / 2 + NAME.gap;
  const middle = { x: reach + NAME.maxWidth, y: reach + NAME.height };
  const level = middle.y - NAME.height / 2;
  const sides: Record<PlacedLabel['side'], ViewStyle> = {
    below: { top: middle.y + reach, left: 0, right: 0 },
    right: { top: level, left: middle.x + reach },
    left: { top: level, right: middle.x + reach },
    above: { bottom: middle.y + reach, left: 0, right: 0 },
  };
  return (
    <Marker coordinate={{ latitude: lat, longitude: lon }} zIndex={layerOf(isLongest ? 'longest' : 'person', index)}>
      {/* Always the same size: the library only ever makes a pin's view bigger, which would move it off its spot. */}
      <View collapsable={false} style={[styles.box, { width: 2 * middle.x, height: 2 * middle.y }]}>
        <Face index={face} size={faceSize} />
        <View testID="name" style={[styles.place, sides[side]]}>
          <View style={[styles.name, isFilled && styles.filled]}>
            <Text variant="label" color={isFilled ? 'onInk' : 'ink'} numberOfLines={1} maxFontSizeMultiplier={MAX_PIN_TEXT_SCALE}>
              {[who, time].filter(Boolean).join(' ')}
            </Text>
          </View>
        </View>
      </View>
    </Marker>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center' },
  place: { position: 'absolute', alignItems: 'center' },
  name: {
    maxWidth: NAME.maxWidth,
    minHeight: NAME.height,
    justifyContent: 'center',
    paddingHorizontal: NAME.padding,
    borderRadius: 7,
    backgroundColor: color.ground,
  },
  filled: { backgroundColor: color.ink },
});
