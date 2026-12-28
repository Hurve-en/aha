import { StyleSheet, View } from 'react-native';
import { Marker } from 'react-native-maps';

import { Text } from '../../components';
import { color, space } from '../../theme';
import { HALO_RADIUS, LABEL_HEIGHT, MAX_LABEL_WIDTH, REACH, type AreaLabel } from './areaLabels';
import { layerOf, MAX_PIN_TEXT_SCALE } from './numberPins';

const BOX = { width: MAX_LABEL_WIDTH + 2 * REACH.right, height: 2 * (REACH.down + LABEL_HEIGHT) };

/** A label near a soft circle, which says "around here" rather than an address. */
export function AreaPin({ label, index }: { label: AreaLabel; index: number }) {
  const { lat, lon, who, time, isLongest, right, down } = label;
  const textColor = isLongest ? 'onInk' : 'ink';
  return (
    <Marker coordinate={{ latitude: lat, longitude: lon }} zIndex={layerOf(isLongest ? 'longest' : 'person', index)}>
      <View collapsable={false} style={styles.box}>
        <View style={styles.halo} />
        <View style={[styles.label, isLongest && styles.longest, { transform: [{ translateX: right }, { translateY: down }] }]}>
          <Text variant="label" color={textColor} numberOfLines={1} maxFontSizeMultiplier={MAX_PIN_TEXT_SCALE} style={styles.who}>
            {who}
          </Text>
          {time ? (
            <Text variant="label" color={textColor} maxFontSizeMultiplier={MAX_PIN_TEXT_SCALE}>
              {time}
            </Text>
          ) : null}
        </View>
      </View>
    </Marker>
  );
}

const styles = StyleSheet.create({
  // The library only ever makes a pin's view bigger, so a box that changed size would leave the pin off its spot.
  box: { ...BOX, alignItems: 'center', justifyContent: 'center' },
  halo: {
    position: 'absolute',
    top: BOX.height / 2 - HALO_RADIUS,
    left: BOX.width / 2 - HALO_RADIUS,
    width: 2 * HALO_RADIUS,
    height: 2 * HALO_RADIUS,
    borderRadius: HALO_RADIUS,
    backgroundColor: color.ink,
    opacity: 0.14,
  },
  label: {
    maxWidth: MAX_LABEL_WIDTH,
    minHeight: LABEL_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.sm,
    borderRadius: LABEL_HEIGHT / 2,
    borderWidth: 1.5,
    borderColor: color.ground,
    backgroundColor: color.ground,
  },
  longest: { backgroundColor: color.ink },
  who: { flexShrink: 1 },
});
