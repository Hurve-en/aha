import { StyleSheet, View } from 'react-native';
import { Marker } from 'react-native-maps';

import { Text } from '../../components';
import { color, size, space } from '../../theme';
import type { PersonLabel } from './labels';
import { MAX_PIN_TEXT_SCALE, PIN_LAYER } from './pins';

const HALO = 56;
const BOX_WIDTH = 200;

/** A label over a soft circle, which says "around here" rather than an address. */
export function PersonPin({ label: { lat, lon, who, time, isLongest } }: { label: PersonLabel }) {
  const textColor = isLongest ? 'onGreen' : 'person';
  return (
    <Marker coordinate={{ latitude: lat, longitude: lon }} zIndex={isLongest ? PIN_LAYER.longest : PIN_LAYER.person}>
      <View collapsable={false} style={styles.box}>
        <View style={styles.halo} />
        <View style={[styles.label, isLongest && styles.longest]}>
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
  box: { width: BOX_WIDTH, height: HALO, alignItems: 'center', justifyContent: 'center' },
  halo: {
    position: 'absolute',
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
