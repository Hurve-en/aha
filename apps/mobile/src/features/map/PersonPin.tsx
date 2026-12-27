import { StyleSheet, View } from 'react-native';
import { Marker } from 'react-native-maps';

import { Text } from '../../components';
import { color, size, space } from '../../theme';
import { MAX_PIN_TEXT_SCALE, pinLayer } from './pins';
import { LABEL_REACH, type SpreadLabel } from './spread';

const HALO = 56;
const BOX_WIDTH = 200;
/** Room for the label when it sits below or above its spot, with its larger text. */
const BOX_HEIGHT = 2 * LABEL_REACH + 8;

/** A label over a soft circle, which says "around here" rather than an address. */
export function PersonPin({ label, index }: { label: SpreadLabel; index: number }) {
  const { lat, lon, who, time, isLongest, shift } = label;
  const textColor = isLongest ? 'onGreen' : 'person';
  return (
    <Marker coordinate={{ latitude: lat, longitude: lon }} zIndex={pinLayer(isLongest ? 'longest' : 'person', index)}>
      <View collapsable={false} style={styles.box}>
        <View style={styles.halo} />
        <View style={[styles.label, isLongest && styles.longest, { transform: [{ translateY: shift }] }]}>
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
  box: { width: BOX_WIDTH, height: BOX_HEIGHT, alignItems: 'center', justifyContent: 'center' },
  halo: {
    position: 'absolute',
    top: (BOX_HEIGHT - HALO) / 2,
    left: (BOX_WIDTH - HALO) / 2,
    width: HALO,
    height: HALO,
    borderRadius: HALO / 2,
    backgroundColor: color.person,
    opacity: 0.14,
  },
  label: {
    maxWidth: '100%',
    minHeight: size.personPin,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.sm,
    borderRadius: size.personPin / 2,
    borderWidth: 1.5,
    borderColor: color.surface,
    backgroundColor: color.personTint,
  },
  longest: { backgroundColor: color.person },
  who: { flexShrink: 1 },
});
